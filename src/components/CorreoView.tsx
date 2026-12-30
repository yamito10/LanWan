import { Copy, Eraser, Loader2, Sparkles } from "lucide-react";
import { type ChangeEvent, type KeyboardEvent, useEffect, useMemo, useRef, useState } from "react";
import { Badge } from "./Badge";
import { Button } from "./Button";
import { Card } from "./Card";
import { copyText } from "../lib/copyText";
import {
  armarCorreo,
  cargarFirma,
  CORREO_CAMPOS,
  CORREO_NOTA_MAX_CHARS,
  type CorreoCampo,
  type CorreoPlantilla,
  datosDeNotaOmitidos,
  datosNoIncluidosEnNota,
  guardarFirma,
  leerPlantilla,
  pedirRedaccion,
} from "../lib/correo";

const PLANTILLA_VACIA = CORREO_CAMPOS.map(({ label }) => `${label}:`).join("\n");

const etiqueta = (campo: CorreoCampo) => CORREO_CAMPOS.find(({ id }) => id === campo)?.label ?? campo;

/** Lo que devolvió la IA y la Nota con la que se hizo. */
type Redaccion = { nota: string; dudosos: string[] };

const labelClass = "text-xs font-black tracking-wide text-[#464554]";
const avisoClass = "rounded-2xl bg-[#fff3cd] p-3 text-xs font-bold leading-relaxed text-[#7c4a03]";

export function CorreoView({ onToast }: { onToast: (message: string) => void }) {
  const [plantilla, setPlantilla] = useState("");
  const [ejecutivo, setEjecutivo] = useState("");
  const [firma, setFirma] = useState(cargarFirma);
  // null = se usa el que venga en la plantilla; texto = escrito a mano.
  const [folioManual, setFolioManual] = useState<string | null>(null);
  const [mensaje, setMensaje] = useState("");
  const [redaccion, setRedaccion] = useState<Redaccion | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const controllerRef = useRef<AbortController | null>(null);
  // Último caso pegado y si el pegado reemplaza toda la plantilla: sirven para
  // no dejar el folio o la redacción de un caso en el siguiente.
  const casoRef = useRef<CorreoPlantilla | null>(null);
  const reemplazaTodoRef = useRef(false);

  // Si se sale del menú mientras redacta, se cancela la petición.
  useEffect(() => () => controllerRef.current?.abort(), []);

  const lectura = useMemo(() => leerPlantilla(plantilla), [plantilla]);
  const { datos } = lectura;
  const folio = folioManual ?? lectura.folio;
  const correo = armarCorreo({ ejecutivo, mensaje, folio, datos, firma });

  const hayPlantilla = Boolean(plantilla.trim());
  const notaLarga = datos.nota.length > CORREO_NOTA_MAX_CHARS;
  const faltanDatos = lectura.faltan.filter((campo) => campo !== "nota");
  // La redacción es de otra Nota: no se deja copiar para no mezclar clientes.
  const desfasada = redaccion !== null && Boolean(mensaje.trim()) && redaccion.nota !== datos.nota;
  const dudosos = useMemo(() => {
    if (!redaccion?.dudosos.length) return [];
    const actuales = datosNoIncluidosEnNota(redaccion.nota, mensaje);
    return redaccion.dudosos.filter((dato) => actuales.includes(dato));
  }, [mensaje, redaccion]);
  const omitidos = useMemo(
    () => (redaccion && mensaje.trim() ? datosDeNotaOmitidos(redaccion.nota, mensaje) : []),
    [mensaje, redaccion],
  );
  const listo = Boolean(mensaje.trim()) && !desfasada && !loading;

  function cancelar() {
    controllerRef.current?.abort();
    controllerRef.current = null;
    setLoading(false);
  }

  function limpiarResultado() {
    cancelar();
    setEjecutivo("");
    setFolioManual(null);
    setMensaje("");
    setRedaccion(null);
    setError("");
  }

  function cambiarPlantilla(event: ChangeEvent<HTMLTextAreaElement>) {
    const value = event.target.value;
    setPlantilla(value);
    if ((event.nativeEvent as InputEvent).inputType !== "insertFromPaste") return;
    // Se pegó otro caso (otro cliente, o el mismo con otra Nota): no se conserva
    // nada del anterior.
    const nueva = leerPlantilla(value).datos;
    const previa = casoRef.current;
    if (nueva.cuenta || nueva.nota) casoRef.current = nueva;
    if (!previa) return;
    const otroCliente =
      Boolean(previa.cuenta && nueva.cuenta) &&
      previa.cuenta !== nueva.cuenta &&
      (previa.razon !== nueva.razon || previa.nota !== nueva.nota);
    const otraNota = reemplazaTodoRef.current && Boolean(nueva.nota) && previa.nota !== nueva.nota;
    if ((otroCliente || otraNota) && (mensaje || ejecutivo || folioManual || loading)) {
      limpiarResultado();
      onToast("Caso nuevo: se quitaron el folio, el ejecutivo y la redacción anteriores.");
    }
  }

  async function redactar() {
    if (loading) return;
    const nota = datos.nota;
    if (!nota) {
      onToast("La plantilla no trae texto en la Nota.");
      return;
    }
    if (notaLarga) {
      onToast(`La Nota pasa de ${CORREO_NOTA_MAX_CHARS.toLocaleString("es-MX")} caracteres.`);
      return;
    }

    const controller = new AbortController();
    controllerRef.current = controller;
    setLoading(true);
    setError("");
    try {
      const nueva = await pedirRedaccion(nota, controller.signal);
      if (controller.signal.aborted) return;
      if (!nueva) {
        setError("La IA no encontró una solicitud en la Nota. Complétala o escribe la redacción a mano.");
        return;
      }
      setRedaccion({ nota, dudosos: datosNoIncluidosEnNota(nota, nueva) });
      setMensaje(nueva);
      onToast("Correo redactado. Revísalo antes de copiarlo.");
    } catch (caught) {
      if (controller.signal.aborted) return;
      const detalle = caught instanceof Error ? caught.message : "No se pudo redactar el correo.";
      setError(`${detalle} También puedes escribir la redacción a mano.`);
    } finally {
      if (controllerRef.current === controller) {
        controllerRef.current = null;
        setLoading(false);
      }
    }
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      void redactar();
    }
  }

  function limpiarTodo() {
    limpiarResultado();
    casoRef.current = null;
    setPlantilla("");
    onToast("Campos limpiados.");
  }

  async function copiarCorreo() {
    const copied = await copyText(correo);
    onToast(copied ? "Correo copiado. Pégalo en tu correo." : "No pude copiar el correo.");
  }

  return (
    <div className="view-fade-in grid gap-6 xl:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]" data-view="correo">
      <Card className="self-start p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-blue-400">Correo</p>
            <h3 className="mt-1 text-xl font-black text-[#1c1b1b]">Plantilla del folio</h3>
            <p className="mt-2 text-xs font-medium leading-relaxed text-[#464554]">
              Pega la plantilla del folio. La IA lee la Nota y redacta el correo para el Ejecutivo Post
              Venta; los datos del cliente se agregan tal como los pegaste.
            </p>
          </div>
          <Badge variant={!hayPlantilla ? "neutral" : lectura.faltan.length ? "warning" : "success"}>
            {hayPlantilla ? `${lectura.llenos.length}/${CORREO_CAMPOS.length}` : "Pendiente"}
          </Badge>
        </div>

        <textarea
          aria-label="Plantilla del folio"
          className="field mt-5 min-h-80 p-4 text-sm leading-relaxed"
          onChange={cambiarPlantilla}
          onKeyDown={handleKeyDown}
          onPaste={(event) => {
            const { selectionStart, selectionEnd, value } = event.currentTarget;
            reemplazaTodoRef.current = !value.trim() || (selectionStart === 0 && selectionEnd === value.length);
          }}
          placeholder={PLANTILLA_VACIA}
          value={plantilla}
        />

        <div className="mt-4 grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto]">
          <Button disabled={loading || !datos.nota || notaLarga} onClick={() => void redactar()} variant="primary">
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
            {loading ? "Redactando…" : redaccion ? "Redactar de nuevo" : "Redactar correo"}
          </Button>
          <Button onClick={limpiarTodo} variant="secondary">
            <Eraser className="h-4 w-4" />
            Limpiar
          </Button>
        </div>
        <p className="mt-3 text-[11px] font-medium text-[#767586]">
          Atajo: Ctrl + Enter. Solo la Nota se envía a Gemini (Google) para redactar.
        </p>

        {hayPlantilla ? (
          <div className="mt-4 space-y-2 empty:hidden" data-testid="correo-avisos">
            {!datos.nota ? (
              <p className={avisoClass}>Falta la Nota: es lo que lee la IA para redactar el correo.</p>
            ) : null}
            {notaLarga ? (
              <p className={avisoClass}>
                La Nota pasa de {CORREO_NOTA_MAX_CHARS.toLocaleString("es-MX")} caracteres. Acórtala para poder
                redactar.
              </p>
            ) : null}
            {faltanDatos.length ? (
              <p className={avisoClass}>Sin dato: {faltanDatos.map(etiqueta).join(", ")}.</p>
            ) : null}
            {lectura.ignoradas.length ? (
              <p className={`${avisoClass} [overflow-wrap:anywhere]`}>
                No son parte de la plantilla y no van en el correo: {lectura.ignoradas.join(" · ")}
              </p>
            ) : null}
          </div>
        ) : null}

        {error ? (
          <p className="mt-4 rounded-2xl bg-[#ffdad6] p-3 text-xs font-bold leading-relaxed text-[#93000a]" role="alert">
            {error}
          </p>
        ) : null}
      </Card>

      <Card className="self-start overflow-hidden">
        <div className="glass-head flex items-center justify-between gap-3 px-5 py-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-blue-400">Salida</p>
            <h3 className="text-lg font-black text-[#1c1b1b]">Correo para el ejecutivo</h3>
          </div>
          {redaccion && listo ? <Badge variant="success">Redactado</Badge> : null}
        </div>

        <div className="grid gap-4 p-5 sm:grid-cols-2">
          <label className="block">
            <span className={labelClass}>Ejecutivo</span>
            <input
              autoComplete="off"
              className="field mt-2 h-10 px-3.5 text-sm"
              onChange={(event) => setEjecutivo(event.target.value)}
              placeholder="Nombre de quien recibe"
              value={ejecutivo}
            />
          </label>
          <label className="block">
            <span className={labelClass}>Tu nombre (firma)</span>
            <input
              autoComplete="off"
              className="field mt-2 h-10 px-3.5 text-sm"
              onChange={(event) => {
                setFirma(event.target.value);
                guardarFirma(event.target.value);
              }}
              placeholder="Se guarda en este navegador"
              value={firma}
            />
          </label>
          <label className="block sm:col-span-2">
            <span className={labelClass}>Folio</span>
            <input
              autoComplete="off"
              className="field mt-2 h-10 px-3.5 font-mono text-sm"
              onChange={(event) => setFolioManual(event.target.value)}
              placeholder="El que generaste en el sistema"
              value={folio}
            />
          </label>
          <label className="block sm:col-span-2">
            <span className={labelClass}>Redacción</span>
            <textarea
              className="field mt-2 min-h-40 p-4 text-sm leading-relaxed"
              data-testid="correo-redaccion"
              disabled={loading}
              onChange={(event) => setMensaje(event.target.value)}
              placeholder={loading ? "Redactando…" : "Aquí aparece lo que redacta la IA. Lo puedes editar."}
              value={mensaje}
            />
          </label>

          {desfasada ? (
            <div className={`${avisoClass} sm:col-span-2`} data-testid="correo-desfasado">
              La Nota cambió después de redactar. Presiona Redactar de nuevo para no mezclar casos.{" "}
              <button
                className="font-black underline underline-offset-2"
                onClick={() => setRedaccion((actual) => actual && { ...actual, nota: datos.nota })}
                type="button"
              >
                Conservar esta redacción
              </button>
            </div>
          ) : null}
          {dudosos.length && !desfasada ? (
            <p className={`${avisoClass} sm:col-span-2`} data-testid="correo-dudosos">
              Revisa estos datos: aparecen en la redacción pero no en la Nota:{" "}
              <span className="font-mono">{dudosos.join(", ")}</span>.
            </p>
          ) : null}
          {omitidos.length && !desfasada ? (
            <p className={`${avisoClass} sm:col-span-2`} data-testid="correo-omitidos">
              Estos datos de la Nota no quedaron en la redacción:{" "}
              <span className="font-mono">{omitidos.join(", ")}</span>. Agrégalos si el ejecutivo los necesita.
            </p>
          ) : null}
        </div>

        <div className="glass-foot p-5">
          {listo && !folio.trim() ? (
            <p className={`${avisoClass} mb-4`} data-testid="correo-sin-folio">
              Falta el folio: el ejecutivo lo usa para identificar el caso.
            </p>
          ) : null}
          <p className="text-[11px] font-bold uppercase tracking-wider text-blue-400">Así queda el correo</p>
          <div
            className="glass-code mt-2 whitespace-pre-wrap rounded-2xl px-4 py-3 text-sm leading-relaxed text-[#1c1b1b] [overflow-wrap:anywhere]"
            data-testid="correo-final"
          >
            {correo}
          </div>
          <Button
            className="mt-4 w-full sm:w-auto"
            disabled={!listo}
            onClick={() => void copiarCorreo()}
            variant="primary"
          >
            <Copy className="h-4 w-4" />
            Copiar correo
          </Button>
        </div>
      </Card>
    </div>
  );
}
