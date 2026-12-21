'use client';
import { useCallback, useEffect, useState } from 'react';
import { Cabecera, Modal } from './ui';
import { api, type Dato } from '@/lib/api';
import { fecha } from '@/lib/formato';

type Modo = 'propuestas' | 'buscar';
const ESTADOS: [string, string][] = [
  ['POR_REVISAR', 'Por revisar'],
  ['ACUMULANDO', 'Juntando votos'],
  ['APROBADA', 'Aprobadas'],
  ['DESCARTADA', 'Descartadas'],
];

export default function Catalogo({ alCambiar }: { alCambiar: () => void }) {
  const [modo, setModo] = useState<Modo>('propuestas');
  return (
    <>
      <Cabecera titulo="Catálogo global" />
      <div className="acc sin-margen">
        <button className={modo === 'propuestas' ? 'primario' : ''} onClick={() => setModo('propuestas')}>Propuestas de clientes</button>
        <button className={modo === 'buscar' ? 'primario' : ''} onClick={() => setModo('buscar')}>Buscar y editar</button>
      </div>
      {modo === 'propuestas' ? <Propuestas alCambiar={alCambiar} /> : <Buscar />}
    </>
  );
}

function Propuestas({ alCambiar }: { alCambiar: () => void }) {
  const [estado, setEstado] = useState('POR_REVISAR');
  const [datos, setDatos] = useState<Dato | null>(null);
  const [error, setError] = useState('');
  const [cargando, setCargando] = useState(true);

  const cargar = useCallback(async () => {
    setCargando(true);
    setError('');
    try {
      setDatos((await api('GET', 'catalogo/propuestas?estado=' + estado)).data);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error');
    }
    setCargando(false);
  }, [estado]);
  useEffect(() => { void cargar(); }, [cargar]);

  return (
    <>
      <div className="cab mt">
        <div className="sub">
          Cuando {datos?.minimoEmpresas ?? 3} empresas distintas crean un producto con el mismo código de barras y el catálogo no lo tiene, aparece aquí.
          Al aprobarlo entra al catálogo; el producto de cada empresa no cambia. Nunca se copia precio ni stock.
        </div>
        <div className="acciones">
          <select value={estado} onChange={(e) => setEstado(e.target.value)} aria-label="Estado de las propuestas">
            {ESTADOS.map(([k, t]) => <option key={k} value={k}>{t}{k === 'POR_REVISAR' && datos ? ' (' + datos.porRevisar + ')' : ''}</option>)}
          </select>
          <button onClick={cargar} disabled={cargando}>{cargando ? 'Actualizando…' : 'Actualizar'}</button>
        </div>
      </div>
      {error ? <div className="error" role="alert">{error}</div> : null}
      {datos === null ? (
        !error ? <div className="vacio">Cargando…</div> : null
      ) : datos.items.length ? (
        <div className="lista-eventos">
          {datos.items.map((p: Dato) => <FilaPropuesta key={p.codigo} p={p} editable={estado === 'POR_REVISAR' || estado === 'ACUMULANDO'} alResolver={() => { void cargar(); alCambiar(); }} />)}
        </div>
      ) : (
        <div className="vacio">No hay propuestas en este estado.</div>
      )}
    </>
  );
}

function FilaPropuesta({ p, editable, alResolver }: { p: Dato; editable: boolean; alResolver: () => void }) {
  const [abierta, setAbierta] = useState(false);
  const [nombre, setNombre] = useState<string>(p.nombreSugerido || '');
  const [marca, setMarca] = useState('');
  const [cantidad, setCantidad] = useState('');
  const [categoria, setCategoria] = useState<string>(p.categoriaSugerida || '');
  const [msg, setMsg] = useState('');
  const [trabajando, setTrabajando] = useState(false);

  async function hacer(accion: 'aprobar' | 'descartar') {
    if (accion === 'descartar' && !window.confirm('¿Descartar esta propuesta? No volverá a juntar votos.')) return;
    setTrabajando(true);
    setMsg('');
    try {
      await api('POST', 'catalogo/propuestas/' + p.codigo + '/' + accion, accion === 'aprobar' ? { nombre, marca, cantidad, categoria } : undefined);
      alResolver();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'Error');
      setTrabajando(false);
    }
  }

  return (
    <div className="log">
      <div className="fila-dos">
        <div>
          <div className="m"><strong>{p.nombreSugerido}</strong></div>
          <div className="sub">{p.codigo} · {p.empresas} empresa(s) · {fecha(p.actualizado)}</div>
        </div>
        <span className={'badge ' + (p.estado === 'POR_REVISAR' ? 'b-EN_MORA' : p.estado === 'APROBADA' ? 'b-ACTIVA' : 'b-BAJA')}>{p.estado.replace(/_/g, ' ')}</span>
      </div>
      <div className="sub mt-s">
        Así lo escribieron: {(p.nombres || []).map((n: Dato) => n.nombre + (n.veces > 1 ? ' (×' + n.veces + ')' : '')).join(' · ')}
      </div>
      {editable ? (
        abierta ? (
          <>
            <label htmlFor={'n' + p.codigo}>Nombre en el catálogo</label>
            <input id={'n' + p.codigo} value={nombre} maxLength={255} onChange={(e) => setNombre(e.target.value)} />
            <label htmlFor={'m' + p.codigo}>Marca (opcional)</label>
            <input id={'m' + p.codigo} value={marca} maxLength={120} onChange={(e) => setMarca(e.target.value)} />
            <label htmlFor={'c' + p.codigo}>Contenido (opcional, ej. 500 g)</label>
            <input id={'c' + p.codigo} value={cantidad} maxLength={60} onChange={(e) => setCantidad(e.target.value)} />
            <label htmlFor={'g' + p.codigo}>Categoría (opcional)</label>
            <input id={'g' + p.codigo} value={categoria} maxLength={255} onChange={(e) => setCategoria(e.target.value)} />
            {msg ? <div className="error">{msg}</div> : null}
            <div className="acc">
              <button className="primario" disabled={trabajando || nombre.trim().length < 2} onClick={() => hacer('aprobar')}>Agregar al catálogo</button>
              <button onClick={() => setAbierta(false)}>Cancelar</button>
            </div>
          </>
        ) : (
          <div className="acc">
            <button className="primario" onClick={() => setAbierta(true)}>Revisar y aprobar</button>
            <button className="peligro" disabled={trabajando} onClick={() => hacer('descartar')}>Descartar</button>
          </div>
        )
      ) : null}
      {!abierta && msg ? <div className="error">{msg}</div> : null}
    </div>
  );
}

function Buscar() {
  const [q, setQ] = useState('');
  const [res, setRes] = useState<Dato | null>(null);
  const [error, setError] = useState('');
  const [buscando, setBuscando] = useState(false);
  const [editando, setEditando] = useState<Dato | null>(null);

  const buscar = useCallback(async (texto: string) => {
    if (texto.trim().length < 2) { setError('Escribe al menos 2 letras o un código.'); return; }
    setBuscando(true);
    setError('');
    try {
      setRes((await api('GET', 'catalogo/buscar?q=' + encodeURIComponent(texto.trim()))).data);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error');
    }
    setBuscando(false);
  }, []);

  return (
    <>
      <form className="barra mt" onSubmit={(e) => { e.preventDefault(); void buscar(q); }}>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nombre, marca o código de barras" aria-label="Buscar en el catálogo" />
        <button className="primario" disabled={buscando}>{buscando ? 'Buscando…' : 'Buscar'}</button>
      </form>
      {res ? <div className="sub mt-s">{res.total} productos en el catálogo.</div> : null}
      {error ? <div className="error" role="alert">{error}</div> : null}
      {res ? (
        res.items.length ? (
          <div className="lista-eventos mt">
            {res.items.map((c: Dato) => (
              <div key={c.codigo} className="log fila-dos">
                <div>
                  <div className="m"><strong>{c.nombre}</strong></div>
                  <div className="sub">{c.codigo}{c.marca ? ' · ' + c.marca : ''}{c.cantidad ? ' · ' + c.cantidad : ''} · {c.fuente}</div>
                </div>
                <button onClick={() => setEditando(c)}>Editar</button>
              </div>
            ))}
          </div>
        ) : <div className="vacio">Sin resultados.</div>
      ) : null}
      {editando ? <EditarProducto c={editando} alCerrar={() => setEditando(null)} alGuardar={() => { setEditando(null); void buscar(q); }} /> : null}
    </>
  );
}

function EditarProducto({ c, alCerrar, alGuardar }: { c: Dato; alCerrar: () => void; alGuardar: () => void }) {
  const [f, setF] = useState({ nombre: c.nombre || '', marca: c.marca || '', cantidad: c.cantidad || '', categoria: c.categoria || '', imagenUrl: c.imagenUrl || '' });
  const [msg, setMsg] = useState('');
  const [trabajando, setTrabajando] = useState(false);
  const campo = (k: keyof typeof f, t: string, max: number) => (
    <>
      <label htmlFor={'e-' + k}>{t}</label>
      <input id={'e-' + k} value={f[k]} maxLength={max} onChange={(e) => setF({ ...f, [k]: e.target.value })} />
    </>
  );

  async function guardar() {
    setTrabajando(true);
    setMsg('');
    try {
      await api('PUT', 'catalogo/' + c.codigo, f);
      alGuardar();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'Error');
      setTrabajando(false);
    }
  }
  async function eliminar() {
    if (!window.confirm('¿Eliminar este producto del catálogo? Los productos que las empresas ya agregaron no se tocan.')) return;
    setTrabajando(true);
    setMsg('');
    try {
      await api('DELETE', 'catalogo/' + c.codigo);
      alGuardar();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'Error');
      setTrabajando(false);
    }
  }

  return (
    <Modal alCerrar={alCerrar}>
      <h3>Editar producto</h3>
      <div className="sub">{c.codigo} · origen {c.fuente}. Al guardar queda como dato propio y las cargas masivas ya no lo pisan.</div>
      {campo('nombre', 'Nombre', 255)}
      {campo('marca', 'Marca', 120)}
      {campo('cantidad', 'Contenido', 60)}
      {campo('categoria', 'Categoría', 255)}
      {campo('imagenUrl', 'Foto (https de Open Food Facts; vacío = sin foto)', 500)}
      {f.imagenUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={f.imagenUrl} alt="" width={96} height={96} style={{ objectFit: 'contain', marginTop: 8, background: '#fff', borderRadius: 8 }} />
      ) : null}
      {msg ? <div className="error">{msg}</div> : null}
      <div className="acc">
        <button className="primario" disabled={trabajando || f.nombre.trim().length < 2} onClick={guardar}>Guardar</button>
        <button className="peligro" disabled={trabajando} onClick={eliminar}>Eliminar</button>
        <button onClick={alCerrar}>Cancelar</button>
      </div>
    </Modal>
  );
}
