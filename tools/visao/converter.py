"""Converte o checkpoint MIT mawiie/FoodSeg103 MobileNetV2 para ONNX (opset 13).
Uso: python converter.py best_model.pth comida.onnx. Requer NumPy.
Mantém a grade de logits de 128x128 antes da expansão final para 512.
"""
import hashlib
import io
import pickle
import sys
import zipfile
from collections import OrderedDict
from pathlib import Path

import numpy as np

origem = Path(sys.argv[1])
if hashlib.sha256(origem.read_bytes()).hexdigest() != "6ecc4da2210d8a2128f6a79670d40f25c8f5ffbf11b3358689669c431896600f":
    raise ValueError("Checkpoint não reconhecido")
arquivo = zipfile.ZipFile(origem)


def tensor(storage, offset, shape, strides, *rest):
    dtype, key = storage
    a = np.frombuffer(arquivo.read("best_model/data/" + key), dtype)
    assert not offset and a.reshape(shape).strides == tuple(v * a.itemsize for v in strides)
    return a.reshape(shape)


class Leitor(pickle.Unpickler):
    def find_class(self, module, name):
        return {("collections", "OrderedDict"): OrderedDict,
                ("torch", "FloatStorage"): "<f4", ("torch", "LongStorage"): "<i8",
                ("torch._utils", "_rebuild_tensor_v2"): tensor}[module, name]

    def persistent_load(self, pid):
        return pid[1], pid[2]


pesos = Leitor(io.BytesIO(arquivo.read("best_model/data.pkl"))).load()

# Campos protobuf usados pelo grafo fixo, conforme onnx/onnx.proto.
def var(n):
    return bytes([n]) if n < 128 else bytes([128 + n % 128]) + var(n >> 7)


def campo(k, v):
    if isinstance(v, int):
        return var(k * 8) + var(v)
    if isinstance(v, str):
        v = v.encode()
    return var(k * 8 + 2) + var(len(v)) + v


def lista(k, values):
    return b''.join(campo(k, v) for v in values)


def atributo(nome, valor):
    if isinstance(valor, list):
        tipo, data = 7, lista(8, valor)
    elif isinstance(valor, int):
        tipo, data = 2, campo(3, valor)
    else:
        tipo, data = 3, campo(4, valor)
    return campo(1, nome) + campo(20, tipo) + data


def info(nome, shape):
    dims = lista(1, [campo(1, d) for d in shape])
    return campo(1, nome) + campo(2, campo(1, campo(1, 1) + campo(2, dims)))


nodes, params = [], []


def const(value):
    a = np.asarray(value, dtype='<f4')
    name = 'w' + str(len(params))
    params.append(lista(1, a.shape) + campo(2, 1) + campo(8, name) + campo(9, a.tobytes()))
    return name


def op(tipo, *args, **attrs):
    name = 'v' + str(len(nodes))
    nodes.append(lista(1, args) + campo(2, name) + campo(4, tipo) +
                 lista(5, [atributo(k, v) for k, v in attrs.items()]))
    return name


def conv(x, prefix, bn=None, stride=1, dil=1, groups=False):
    w = pesos[prefix + '.weight']
    b = pesos.get(prefix + '.bias', np.zeros(len(w), dtype=np.float32))
    if bn:
        scale = pesos[bn + '.weight'] / np.sqrt(pesos[bn + '.running_var'] + 1e-5)
        w = w * scale[:, None, None, None]
        b = (b - pesos[bn + '.running_mean']) * scale + pesos[bn + '.bias']
    return op('Conv', x, const(w), const(b), group=len(w) if groups else 1,
              strides=[stride]*2, dilations=[dil]*2, pads=[w.shape[2]//2*dil]*4)


zero, seis = const(0), const(6)


def bloco(x, p, **args):
    return op('Clip', conv(x, p+'.0', p+'.1', **args), zero, seis)


enc = 'encoder.features.'
x = bloco('foto', enc+'0', stride=2)
for i in range(1, 18):
    p = enc + str(i) + '.conv.'
    original = x
    if i > 1:
        x = bloco(x, p+'0')
    k = 0 if i == 1 else 1
    x = bloco(x, p+str(k), groups=True, stride=2 if i in (2, 4, 7) else 1, dil=2 if i >= 14 else 1)
    x = conv(x, p+str(k+1), p+str(k+2))
    if i in (3, 5, 6, 8, 9, 10, 12, 13, 15, 16):
        x = op('Add', original, x)
    if i == 3:
        baixo = x
x = bloco(x, enc+'18')


def separar(x, p, bn, dil=1):
    x = conv(x, p+'.0', groups=True, dil=dil)
    return op('Relu', conv(x, p+'.1', bn))


def ampliar(x, escala):
    return op('Resize', x, '', const([1,1,escala,escala]), mode='linear',
              coordinate_transformation_mode='align_corners')


p = 'decoder.aspp.0.convs.'
ramos = [op('Relu', conv(x, p+'0.0', p+'0.1'))]
for i, dil in enumerate((12, 24, 36), 1):
    ramos.append(separar(x, p+str(i)+'.0', p+str(i)+'.1', dil))
global_ = op('Relu', conv(op('GlobalAveragePool', x), p+'4.1', p+'4.2'))
ramos.append(ampliar(global_, 32))
x = op('Relu', conv(op('Concat', *ramos, axis=1), 'decoder.aspp.0.project.0', 'decoder.aspp.0.project.1'))
x = ampliar(separar(x, 'decoder.aspp.1', 'decoder.aspp.2'), 4)
baixo = op('Relu', conv(baixo, 'decoder.block1.0', 'decoder.block1.1'))
x = separar(op('Concat', x, baixo, axis=1), 'decoder.block2.0', 'decoder.block2.1')
x = conv(x, 'segmentation_head.0')
graph = (lista(1, nodes) + campo(2, 'Capiba') + lista(5, params) +
         campo(11, info('foto', [1,3,512,512])) + campo(12, info(x, [1,104,128,128])))
Path(sys.argv[2]).write_bytes(campo(1, 8) + campo(7, graph) + campo(8, campo(2, 13)))
