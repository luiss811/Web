import { useEffect, useState } from 'react';
import { useApp } from '../context/AppContext';
import { exportKanekTransfer, parseKanekTransfer, readKanekFragment } from '../utils/kanekTransfer';
import type { KanekTransfer } from '../utils/kanekTransfer';

function initialTransfer(): { data: KanekTransfer | null; error: string | null } {
  try { return { data: readKanekFragment(window.location.hash), error: null }; }
  catch { return { data: null, error: 'El enlace de Kanek no contiene un catálogo válido.' }; }
}

export function KanekBridge() {
  const { minerals } = useApp();
  const [initial] = useState(initialTransfer);
  const [received, setReceived] = useState(initial.data);
  const [expanded, setExpanded] = useState(() => window.location.hash.startsWith('#kanek='));
  const [input, setInput] = useState('');
  const [message, setMessage] = useState(initial.error);
  const [online, setOnline] = useState(navigator.onLine);

  useEffect(() => {
    if (window.location.hash.startsWith('#kanek=')) {
      history.replaceState(history.state, '', window.location.pathname + window.location.search);
    }
    const connection = () => setOnline(navigator.onLine);
    window.addEventListener('online', connection); window.addEventListener('offline', connection);
    return () => { window.removeEventListener('online', connection); window.removeEventListener('offline', connection); };
  }, []);

  const importText = (source: string) => {
    try {
      const data = parseKanekTransfer(source);
      setReceived(data); setInput(''); setMessage(`${data.minerals.length} minerales recibidos para consulta.`);
    } catch (error) { setMessage(error instanceof Error ? error.message : 'No se pudo leer el archivo.'); }
  };

  const exportText = async () => {
    try {
      const source = JSON.stringify(received ?? exportKanekTransfer(minerals), null, 2);
      setInput(source);
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(source);
        setMessage('Copiado. En Kanek abre Campo y web y pulsa Pegar datos de la web.');
      } else { setMessage('Selecciona el JSON y cópialo para pegarlo en Kanek.'); }
    } catch { setMessage('No se pudo copiar. Selecciona el JSON y cópialo manualmente.'); }
  };

  return <section className="max-w-7xl w-full mx-auto px-4 py-3 relative z-20" aria-label="Intercambio con Kanek">
    <button type="button" aria-expanded={expanded} aria-controls="kanek-interchange"
      className="rounded-xl border border-emerald-500 px-4 py-2 text-sm font-bold focus-visible:outline-2 focus-visible:outline-emerald-500"
      onClick={() => setExpanded(!expanded)}>Conectar con Kanek · TV / móvil</button>
    {expanded && <div id="kanek-interchange" className="mt-3 rounded-2xl border border-mineral-400 p-4 space-y-3 bg-white dark:bg-mineral-900">
      <h2 className="text-xl font-bold">Intercambio de catálogo</h2>
      <p className="text-sm">Recibe una página de Kanek o devuelve los minerales consultados en esta web. Los datos recibidos son de consulta y no modifican el inventario ni las cuentas.</p>
      {!online && <p role="status">Sin conexión. Puedes trabajar con la transferencia recibida; la API requiere conexión.</p>}
      <label className="block text-sm">JSON de Kanek
        <textarea aria-label="JSON de Kanek" maxLength={2_000_000} rows={5}
          value={input} onChange={(event) => setInput(event.target.value)}
          className="block w-full mt-1 rounded border p-2 text-sm font-mono bg-white dark:bg-mineral-950"
          placeholder="Pega aquí los datos copiados desde Campo y web" />
      </label>
      <div className="flex flex-wrap gap-3">
        <button type="button" className="border rounded-lg px-3 py-2" disabled={!input.trim()} onClick={() => importText(input)}>Importar JSON</button>
        <button type="button" className="border rounded-lg px-3 py-2" disabled={!received && minerals.length === 0} onClick={exportText}>Copiar para Kanek</button>
        <label className="border rounded-lg px-3 py-2 cursor-pointer">Leer archivo JSON
          <input type="file" accept="application/json,.json" className="block max-w-full text-sm"
            onChange={async (event) => {
              const file = event.target.files?.[0];
              if (!file) return;
              if (file.size > 2_000_000) { setMessage('El archivo excede 2 MB.'); return; }
              try { importText(await file.text()); } catch { setMessage('No se pudo leer el archivo.'); }
              event.target.value = '';
            }} />
        </label>
        {received && <button type="button" className="border rounded-lg px-3 py-2" onClick={() => { setReceived(null); setInput(''); setMessage(null); }}>Borrar datos recibidos</button>}
      </div>
      {message && <p role="status" className="text-sm font-semibold">{message}</p>}
      {received && <div className="space-y-3">
        <p className="font-bold">{received.minerals.length} minerales recibidos de Kanek</p>
        {received.observation && <p className="text-sm">Observación compartida: {received.observation.latitude.toFixed(6)}, {received.observation.longitude.toFixed(6)} · precisión ±{received.observation.accuracyMeters.toFixed(1)} m.</p>}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {received.minerals.map((mineral) => <article key={mineral.id} className="border rounded-xl p-3 break-words">
            <h3 className="font-bold">{mineral.name}</h3><p>{mineral.chemicalFormula}</p>
            <p className="text-sm">{mineral.crystalSystem}</p><p className="text-sm">{mineral.description}</p>
          </article>)}
        </div>
      </div>}
    </div>}
  </section>;
}
