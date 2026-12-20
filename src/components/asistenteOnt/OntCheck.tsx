import type { EstadoPotencia } from "../../lib/asistenteOnt";

/** Ícono de estado. Al cambiar `estado` o `firma` se vuelve a montar y la palomita se dibuja otra vez. */
export function OntCheck({ estado = "none", firma = "", size = 28 }: { estado?: EstadoPotencia; firma?: string; size?: number }) {
  return (
    <span
      aria-hidden="true"
      className={`ont-chk ont-chk-${estado}`}
      data-estado={estado}
      key={estado + firma}
      style={{ width: size, height: size }}
    >
      <svg viewBox="0 0 24 24">
        <circle className="ont-chk-ring" cx="12" cy="12" r="10.5" />
        {estado === "ok" ? <path className="ont-chk-mark" d="M7 12.4l3.3 3.3L17.2 8.8" /> : null}
        {estado === "bad" ? <path className="ont-chk-mark" d="M8.2 8.2l7.6 7.6M15.8 8.2l-7.6 7.6" /> : null}
        {estado === "warn" ? <path className="ont-chk-mark" d="M12 7v6.2M12 16.6v.4" /> : null}
      </svg>
    </span>
  );
}
