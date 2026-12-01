# -*- coding: utf-8 -*-
"""Dobles de prueba externos (np_mod, sf_mod) y fixtures sinteticos WAV para AT-01.

Reglas:
- Solo sustituyen dependencias externas (numpy, soundfile/cffi) e inyectan fallos.
- Nunca sustituyen InputAnchorProbe, B1PreadVirtualReader, B2ReopenVerifiedReader,
  _evaluate_b1_independent, _evaluate_b2_independent ni los auxiliares de cierre.
- Permiten que B1 ejecute os.pread real sobre el ancla via los @ffi.callback reales
  y que B2 ejecute os.open / os.fstat / os.close reales sobre dir_fd.
"""
import math
import os
import struct


class _FakeCtypes:
    def __init__(self, owner):
        self.data = owner


class MiniArray:
    """Arreglo 1D/2D minimalista compatible con las operaciones usadas por B1/B2."""

    def __init__(self, rows, dtype="float64", ndim=None):
        self._dtype = str(dtype)
        if ndim == 1:
            self._is_2d = False
            self._data = [self._cast_scalar(x) for x in rows]
            self.shape = (len(self._data),)
        else:
            self._is_2d = True
            self._data = [[self._cast_scalar(v) for v in r] for r in rows]
            cols = len(self._data[0]) if self._data else 2
            self.shape = (len(self._data), cols)
        self.ctypes = _FakeCtypes(self)

    def _cast_scalar(self, val):
        if "float32" in self._dtype or "<f4" in self._dtype:
            return struct.unpack("<f", struct.pack("<f", float(val)))[0]
        return float(val)

    def copy(self):
        if self._is_2d:
            return MiniArray([list(r) for r in self._data], dtype=self._dtype, ndim=2)
        return MiniArray(list(self._data), dtype=self._dtype, ndim=1)

    def astype(self, dtype):
        return MiniArray(self._data, dtype=str(dtype), ndim=2 if self._is_2d else 1)

    def reshape(self, new_shape):
        if len(new_shape) != 2:
            raise ValueError("MiniArray solo soporta reshape 2D")
        rows_n, cols_n = new_shape
        flat = [x for r in self._data for x in r] if self._is_2d else list(self._data)
        if rows_n * cols_n != len(flat):
            raise ValueError(f"reshape incompatible: {len(flat)} vs {new_shape}")
        out = [flat[i * cols_n : (i + 1) * cols_n] for i in range(rows_n)]
        return MiniArray(out, dtype=self._dtype, ndim=2)

    def __getitem__(self, item):
        if isinstance(item, slice):
            return MiniArray(self._data[item], dtype=self._dtype, ndim=2 if self._is_2d else 1)
        if isinstance(item, tuple) and len(item) == 2 and self._is_2d:
            return self._data[item[0]][item[1]]
        return self._data[item]

    def __setitem__(self, item, value):
        if isinstance(item, tuple) and len(item) == 2 and self._is_2d:
            self._data[item[0]][item[1]] = self._cast_scalar(value)
            return
        self._data[item] = value

    def _binop(self, other, op):
        if isinstance(other, (int, float)):
            if self._is_2d:
                return MiniArray([[op(v, other) for v in r] for r in self._data], dtype="float64", ndim=2)
            return MiniArray([op(v, other) for v in self._data], dtype="float64", ndim=1)
        if isinstance(other, MiniArray):
            if self.shape != other.shape:
                raise ValueError(f"shape mismatch: {self.shape} vs {other.shape}")
            if self._is_2d:
                return MiniArray(
                    [[op(a, b) for a, b in zip(ra, rb)] for ra, rb in zip(self._data, other._data)],
                    dtype="float64",
                    ndim=2,
                )
            return MiniArray([op(a, b) for a, b in zip(self._data, other._data)], dtype="float64", ndim=1)
        return NotImplemented

    def __sub__(self, other):
        return self._binop(other, lambda a, b: a - b)

    def __add__(self, other):
        return self._binop(other, lambda a, b: a + b)

    def __mul__(self, other):
        return self._binop(other, lambda a, b: a * b)

    def __rmul__(self, other):
        return self.__mul__(other)

    def __truediv__(self, other):
        return self._binop(other, lambda a, b: a / b)


class FakeNumPy:
    float64 = "float64"
    float32 = "float32"
    int16 = "int16"

    def arange(self, n, dtype="float64"):
        return MiniArray(range(int(n)), dtype=str(dtype), ndim=1)

    def sin(self, arr):
        return MiniArray([math.sin(x) for x in arr._data], dtype="float64", ndim=1)

    def cos(self, arr):
        return MiniArray([math.cos(x) for x in arr._data], dtype="float64", ndim=1)

    def stack(self, arrays, axis=1):
        if axis != 1 or len(arrays) != 2:
            raise ValueError("stack solo soporta 2 vectores axis=1")
        return MiniArray(
            [[a, b] for a, b in zip(arrays[0]._data, arrays[1]._data)],
            dtype="float64",
            ndim=2,
        )

    def empty(self, shape, dtype="float64"):
        rows_n, cols_n = shape
        return MiniArray([[0.0] * cols_n for _ in range(rows_n)], dtype=str(dtype), ndim=2)

    def frombuffer(self, buf, dtype="<f4"):
        if str(dtype) != "<f4":
            raise ValueError(f"dtype no soportado: {dtype}")
        count = len(buf) // 4
        vals = struct.unpack("<" + ("f" * count), buf[: count * 4])
        return MiniArray(vals, dtype="float32", ndim=1)

    def concatenate(self, arrays, axis=0):
        if axis != 0:
            raise ValueError("concatenate solo soporta axis=0")
        rows = []
        for a in arrays:
            rows.extend([list(r) for r in a._data])
        return MiniArray(rows, dtype="float64", ndim=2)

    def abs(self, arr):
        if arr._is_2d:
            return MiniArray([[abs(v) for v in r] for r in arr._data], dtype="float64", ndim=2)
        return MiniArray([abs(v) for v in arr._data], dtype="float64", ndim=1)

    def max(self, arr):
        if arr._is_2d:
            vals = [v for r in arr._data for v in r]
        else:
            vals = arr._data
        return max(vals) if vals else 0.0


def build_synthetic_float32_wav(sonda_mod, np_mod):
    """Genera un contenedor RIFF/WAVE float32 sintetico (sin audio musical)."""
    base = sonda_mod._build_analytic_base_signal(np_mod)
    f32 = base.astype(np_mod.float32)
    expected_f64 = f32.astype(np_mod.float64)
    pcm_bytes = bytearray()
    for r in f32._data:
        pcm_bytes.extend(struct.pack("<ff", r[0], r[1]))

    sr = sonda_mod.SYNTH_SR
    ch = sonda_mod.SYNTH_CHANNELS
    bps = 32
    block_align = ch * (bps // 8)
    byte_rate = sr * block_align
    data_size = len(pcm_bytes)
    riff_size = 4 + (8 + 16) + (8 + data_size)
    hdr = struct.pack(
        "<4sI4s4sIHHIIHH4sI",
        b"RIFF",
        riff_size,
        b"WAVE",
        b"fmt ",
        16,
        3,
        ch,
        sr,
        byte_rate,
        block_align,
        bps,
        b"data",
        data_size,
    )
    return bytes(hdr) + bytes(pcm_bytes), expected_f64


def _parse_wav_info_from_bytes(raw):
    if len(raw) < 44 or raw[0:4] != b"RIFF" or raw[8:12] != b"WAVE":
        raise RuntimeError("No es RIFF/WAVE valido")
    offset = 12
    sr = ch = bps = 0
    data_off = data_len = 0
    while offset + 8 <= len(raw):
        cid = raw[offset : offset + 4]
        csz = struct.unpack_from("<I", raw, offset + 4)[0]
        body = offset + 8
        if cid == b"fmt ":
            fmt_tag, ch, sr, _br, _ba, bps = struct.unpack_from("<HHIIHH", raw, body)
            if fmt_tag != 3 or bps != 32:
                raise RuntimeError("Solo float32 IEEE soportado en fixture")
        elif cid == b"data":
            data_off = body
            data_len = csz
            break
        offset = body + csz + (csz & 1)
    frames = data_len // (ch * 4)
    return sr, ch, frames, data_off


class _FakeSFInfo:
    def __init__(self):
        self.frames = 0
        self.samplerate = 0
        self.channels = 0


class _FakeFFI:
    NULL = object()

    def callback(self, _sig):
        return lambda fn: fn

    def new_handle(self, obj):
        return obj

    def new(self, ctype, init=None):
        if "SF_INFO" in ctype:
            return _FakeSFInfo()
        return dict(init or {})

    def buffer(self, ptr, size):
        return memoryview(ptr)[:size]

    def string(self, s):
        return s if isinstance(s, bytes) else str(s).encode("utf-8")

    def cast(self, _ctype, obj):
        return obj


class _FakeVHandle:
    def __init__(self, vio, sfinfo, userdata, sr, ch, frames, data_off):
        self.vio = vio
        self.sfinfo = sfinfo
        self.userdata = userdata
        self.sr = sr
        self.ch = ch
        self.frames = frames
        self.data_off = data_off
        self.cur_frame = 0


class _FakeSND:
    SFM_READ = 0x10

    def __init__(self, faults=None):
        self.faults = faults or {}
        self.open_calls = 0
        self.read_calls = 0
        self.close_calls = 0
        self.last_error = b"ok"

    def _maybe_trigger(self, key, call_idx):
        spec = self.faults.get(key)
        if spec is None:
            return None
        target_call, action = spec
        if target_call is None or target_call == call_idx:
            if isinstance(action, BaseException):
                raise action
            if callable(action):
                return action()
            return action
        return None

    def sf_open_virtual(self, vio, _mode, sfinfo, userdata):
        self.open_calls += 1
        trig = self._maybe_trigger("sf_open_virtual", self.open_calls)
        if trig == "RETURN_NULL":
            self.last_error = b"injected sf_open_virtual NULL"
            return _FakeFFI.NULL

        flen = vio["get_filelen"](userdata)
        if flen < 0:
            self.last_error = b"get_filelen returned -1"
            return _FakeFFI.NULL
        hdr = bytearray(44)
        vio["seek"](0, os.SEEK_SET, userdata)
        got = vio["read"](hdr, 44, userdata)
        if got < 44:
            self.last_error = b"short wav header"
            return _FakeFFI.NULL
        sr, ch, frames, data_off = _parse_wav_info_from_bytes(bytes(hdr))
        data_end = data_off + frames * ch * 4
        if flen > data_end:
            # Simula el escaneo de chunks RIFF posteriores a data en libsndfile
            vio["seek"](data_end, os.SEEK_SET, userdata)
            vio["read"](bytearray(min(8, flen - data_end)), min(8, flen - data_end), userdata)
        sfinfo.samplerate = sr
        sfinfo.channels = ch
        sfinfo.frames = frames
        return _FakeVHandle(vio, sfinfo, userdata, sr, ch, frames, data_off)

    def sf_seek(self, handle, frame_index, whence):
        if whence != os.SEEK_SET:
            return -1
        if frame_index < 0 or frame_index > handle.frames:
            return -1
        byte_off = handle.data_off + int(frame_index) * handle.ch * 4
        rc = handle.vio["seek"](byte_off, os.SEEK_SET, handle.userdata)
        if rc < 0:
            return -1
        handle.cur_frame = int(frame_index)
        return handle.cur_frame

    def sf_readf_double(self, handle, arr, req_frames):
        self.read_calls += 1
        self._maybe_trigger("sf_readf_double", self.read_calls)

        avail = max(0, handle.frames - handle.cur_frame)
        to_read = min(int(req_frames), avail)
        if to_read <= 0:
            return 0
        want_bytes = to_read * handle.ch * 4
        buf = bytearray(want_bytes)
        got_bytes = handle.vio["read"](buf, want_bytes, handle.userdata)
        got_frames = got_bytes // (handle.ch * 4)
        for i in range(got_frames):
            s0, s1 = struct.unpack_from("<ff", buf, i * 8)
            arr._data[i][0] = float(s0)
            arr._data[i][1] = float(s1)
        handle.cur_frame += got_frames
        return got_frames

    def sf_close(self, _handle):
        self.close_calls += 1
        trig = self._maybe_trigger("sf_close", self.close_calls)
        if trig is not None:
            return int(trig)
        return 0

    def sf_strerror(self, _handle):
        return self.last_error


class FakeSoundFileObj:
    def __init__(self, fd_or_bio, faults=None, open_idx=1):
        self.faults = faults or {}
        self.open_idx = open_idx
        self.closed = False
        self.fd_r = fd_or_bio if isinstance(fd_or_bio, int) else None
        if self.fd_r is not None:
            st = os.fstat(self.fd_r)
            raw = os.pread(self.fd_r, st.st_size, 0)
        else:
            raw = fd_or_bio.getvalue()
        self.sr, self.ch, self.frames, self.data_off = _parse_wav_info_from_bytes(raw)
        self._raw = raw
        self._cur_frame = 0
        self.read_calls = 0

    def __enter__(self):
        return self

    def __exit__(self, _exc_type, _exc, _tb):
        self.close()

    def seek(self, frame_index):
        idx = int(frame_index)
        if idx < 0 or idx > self.frames:
            raise RuntimeError("seek fuera de rango")
        self._cur_frame = idx
        return idx

    def read(self, num_frames=-1, dtype="float64", always_2d=True):
        self.read_calls += 1
        spec = self.faults.get("b2_read")
        if spec is not None:
            target_call, action = spec
            if target_call is None or target_call == self.read_calls:
                if isinstance(action, BaseException):
                    raise action
                if callable(action):
                    action()

        if num_frames is None or num_frames < 0:
            n = self.frames - self._cur_frame
        else:
            n = min(int(num_frames), self.frames - self._cur_frame)
        rows = []
        for i in range(n):
            off = self.data_off + (self._cur_frame + i) * 8
            s0, s1 = struct.unpack_from("<ff", self._raw, off)
            rows.append([float(s0), float(s1)])
        self._cur_frame += n
        return MiniArray(rows, dtype="float64", ndim=2)

    def close(self):
        spec = self.faults.get("b2_sf_close")
        if spec is not None:
            target_call, action = spec
            if target_call is None or target_call == self.open_idx:
                if isinstance(action, BaseException):
                    raise action
        self.closed = True


class FakeSoundFileModule:
    def __init__(self, faults=None):
        self.faults = faults or {}
        self._ffi = _FakeFFI()
        self._snd = _FakeSND(faults=self.faults)
        self._snd_access_count = 0
        self.soundfile_open_calls = 0
        self.captured_b2_fds = []

    @property
    def _snd(self):
        self._snd_access_count += 1
        spec = self.faults.get("b1_snd_access")
        if spec is not None:
            target_call, action = spec
            if target_call == self._snd_access_count:
                if isinstance(action, BaseException):
                    raise action
        return self._snd_impl

    @_snd.setter
    def _snd(self, val):
        self._snd_impl = val

    def SoundFile(self, file_arg, mode="r", closefd=False):
        if isinstance(file_arg, int):
            self.captured_b2_fds.append(file_arg)
            self.soundfile_open_calls += 1
            spec = self.faults.get("b2_soundfile_open")
            if spec is not None:
                target_call, action = spec
                if target_call is None or target_call == self.soundfile_open_calls:
                    if isinstance(action, BaseException):
                        raise action
            return FakeSoundFileObj(file_arg, faults=self.faults, open_idx=self.soundfile_open_calls)
        return FakeSoundFileObj(file_arg, faults=self.faults, open_idx=0)
