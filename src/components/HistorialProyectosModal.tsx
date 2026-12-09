"use strict";

import React, { useState, useMemo, useRef } from "react";
import {
  ProyectoGuardado,
  useProyectosGuardados,
} from "@/lib/proyectosStorage";
import { generarYDescargarNormaLegal } from "@/lib/normaGenerator";
import { generarYDescargarAdenda } from "@/lib/adendaGenerator";
import { generarYDescargarCaratulaDocx } from "@/lib/caratulaDocxGenerator";
import {
  Search,
  Download,
  Upload,
  FileText,
  FileCheck2,
  FileSpreadsheet,
  Trash2,
  ExternalLink,
  X,
  Loader2,
  Calendar,
  Building2,
  HardHat,
  AlertCircle,
  CheckCircle2,
} from "lucide-react";
import { formatearFechaCorta } from "@/lib/formatters";

interface HistorialProyectosModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCargarProyecto: (proyecto: ProyectoGuardado) => void;
}

export default function HistorialProyectosModal({
  isOpen,
  onClose,
  onCargarProyecto,
}: HistorialProyectosModalProps) {
  const {
    proyectos,
    isCargando,
    eliminar,
    exportarRespaldo,
    importarRespaldo,
  } = useProyectosGuardados();

  const [busqueda, setBusqueda] = useState<string>("");
  const [descargandoId, setDescargandoId] = useState<string | null>(null);
  const [mensajeInfo, setMensajeInfo] = useState<string | null>(null);
  const [mensajeError, setMensajeError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Filtrado reactivo por N° de Expediente, Nombre de Obra o Empresa
  const proyectosFiltrados = useMemo(() => {
    if (!busqueda.trim()) return proyectos;
    const q = busqueda.toLowerCase().trim();
    return proyectos.filter(
      (p) =>
        (p.expediente && p.expediente.toLowerCase().includes(q)) ||
        (p.obra && p.obra.toLowerCase().includes(q)) ||
        (p.empresa && p.empresa.toLowerCase().includes(q))
    );
  }, [proyectos, busqueda]);

  if (!isOpen) return null;

  const handleDescargarNorma = async (p: ProyectoGuardado) => {
    try {
      setDescargandoId(`${p.id}-norma`);
      setMensajeError(null);
      await generarYDescargarNormaLegal(p.datosFormulario);
      setMensajeInfo(`Proyecto de Norma Legal generado con éxito para ${p.expediente}.`);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Error al generar la norma legal.";
      setMensajeError(msg);
    } finally {
      setDescargandoId(null);
    }
  };

  const handleDescargarAdenda = async (p: ProyectoGuardado) => {
    try {
      setDescargandoId(`${p.id}-adenda`);
      setMensajeError(null);
      await generarYDescargarAdenda(p.datosFormulario);
      setMensajeInfo(`Proyecto de Adenda generado con éxito para ${p.expediente}.`);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Error al generar la adenda.";
      setMensajeError(msg);
    } finally {
      setDescargandoId(null);
    }
  };

  const handleDescargarCaratula = async (p: ProyectoGuardado) => {
    try {
      setDescargandoId(`${p.id}-caratula`);
      setMensajeError(null);
      await generarYDescargarCaratulaDocx(p.datosFormulario);
      setMensajeInfo(`Carátula (.docx) generada con éxito para ${p.expediente}.`);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Error al generar la carátula.";
      setMensajeError(msg);
    } finally {
      setDescargandoId(null);
    }
  };

  const handleEliminar = (id: string, expediente: string) => {
    if (confirm(`¿Confirma que desea eliminar el proyecto "${expediente}" del historial local?`)) {
      eliminar(id);
      setMensajeInfo("Proyecto eliminado del almacenamiento local.");
    }
  };

  const handleSeleccionarArchivoImportacion = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setMensajeError(null);
      const res = await importarRespaldo(file);
      setMensajeInfo(
        `Respaldo importado correctamente: se cargaron ${res.importados} proyecto(s). Total: ${res.total}.`
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Error al importar el archivo JSON.";
      setMensajeError(msg);
    } finally {
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-white w-full max-w-5xl rounded-2xl shadow-2xl border border-slate-200 flex flex-col max-h-[92vh] overflow-hidden">
        {/* ENCABEZADO MODAL */}
        <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between border-b border-slate-800 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#0038A8] flex items-center justify-center text-white shadow-md">
              <FileCheck2 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold tracking-tight">Proyectos Guardados en Navegador</h2>
              <p className="text-xs text-slate-400">
                Historial 100% local (localStorage). Guarde, edite y respalde sus proyectos en formato .JSON.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-xl transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* BARRA DE HERRAMIENTAS: BÚSQUEDA Y RESPALDOS */}
        <div className="p-4 sm:p-6 bg-slate-50 border-b border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3 shrink-0">
          {/* Buscador */}
          <div className="relative w-full sm:w-96">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar por N° Expediente, Obra o Empresa..."
              className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#0038A8]/30 focus:border-[#0038A8] bg-white text-slate-900 shadow-2xs font-medium"
            />
          </div>

          {/* Botones de Respaldo */}
          <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
            <input
              type="file"
              ref={fileInputRef}
              accept=".json"
              onChange={handleSeleccionarArchivoImportacion}
              className="hidden"
            />

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white border border-slate-300 text-slate-700 hover:bg-slate-100 rounded-xl text-xs font-bold transition-all shadow-2xs"
              title="Restaurar proyectos guardados desde un archivo .json"
            >
              <Upload className="w-3.5 h-3.5 text-[#0038A8]" /> Importar Respaldo (.json)
            </button>

            <button
              type="button"
              onClick={exportarRespaldo}
              disabled={proyectos.length === 0}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#0038A8] hover:bg-[#002b80] text-white rounded-xl text-xs font-bold transition-all shadow-2xs disabled:opacity-50 disabled:cursor-not-allowed"
              title="Descargar todos los proyectos guardados en archivo .json"
            >
              <Download className="w-3.5 h-3.5" /> Exportar Respaldo (.json)
            </button>
          </div>
        </div>

        {/* NOTIFICACIONES INLINE */}
        {mensajeInfo && (
          <div className="px-6 py-2.5 bg-emerald-50 border-b border-emerald-200 text-emerald-800 text-xs flex items-center justify-between shrink-0">
            <span className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              {mensajeInfo}
            </span>
            <button
              type="button"
              onClick={() => setMensajeInfo(null)}
              className="text-emerald-700 hover:text-emerald-900"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {mensajeError && (
          <div className="px-6 py-2.5 bg-red-50 border-b border-red-200 text-red-800 text-xs flex items-center justify-between shrink-0">
            <span className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
              {mensajeError}
            </span>
            <button
              type="button"
              onClick={() => setMensajeError(null)}
              className="text-red-700 hover:text-red-900"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* CUERPO DEL HISTORIAL (LISTA DE PROYECTOS) */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-3">
          {isCargando ? (
            <div className="py-12 flex flex-col items-center justify-center text-slate-400 gap-2">
              <Loader2 className="w-6 h-6 animate-spin text-[#0038A8]" />
              <p className="text-xs">Cargando proyectos guardados...</p>
            </div>
          ) : proyectosFiltrados.length === 0 ? (
            <div className="py-14 text-center border-2 border-dashed border-slate-200 rounded-2xl p-6 bg-slate-50/50">
              <FileSpreadsheet className="w-10 h-10 text-slate-300 mx-auto mb-2" />
              <h3 className="text-sm font-bold text-slate-700">No se encontraron proyectos guardados</h3>
              <p className="text-xs text-slate-500 max-w-sm mx-auto mt-1">
                {busqueda
                  ? "No hay coincidencias para el criterio de búsqueda ingresado."
                  : "Cuando configure una alteración contractual, presione \"Guardar Proyecto\" para conservar su trabajo en este navegador."}
              </p>
            </div>
          ) : (
            proyectosFiltrados.map((p) => {
              const isDownloadingNorma = descargandoId === `${p.id}-norma`;
              const isDownloadingAdenda = descargandoId === `${p.id}-adenda`;
              const isDownloadingCaratula = descargandoId === `${p.id}-caratula`;

              return (
                <div
                  key={p.id}
                  className="bg-white border border-slate-200 hover:border-blue-300 rounded-2xl p-4 sm:p-5 shadow-2xs hover:shadow-xs transition-all space-y-3"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono text-xs font-black bg-blue-50 text-[#0038A8] px-2.5 py-0.5 rounded-lg border border-blue-200">
                          {p.expediente || "Sin Expediente"}
                        </span>
                        <span className="text-[11px] font-bold px-2 py-0.5 rounded-lg bg-slate-100 text-slate-700">
                          {p.tipoNorma}
                        </span>
                        <span className="text-[11px] text-slate-500 flex items-center gap-1 font-medium">
                          <Calendar className="w-3 h-3 text-slate-400" />
                          Actualizado: {formatearFechaCorta(p.updatedAt.slice(0, 10))}
                        </span>
                      </div>

                      <h4 className="text-sm font-bold text-slate-900 flex items-center gap-1.5 pt-1">
                        <HardHat className="w-4 h-4 text-amber-600 shrink-0" />
                        {p.obra || "Obra sin denominación"}
                      </h4>

                      <p className="text-xs text-slate-600 flex items-center gap-1.5">
                        <Building2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        Empresa: <strong className="text-slate-800">{p.empresa || "Sin contratista"}</strong>
                      </p>
                    </div>

                    {/* Botón Ver / Editar */}
                    <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          onCargarProyecto(p);
                          onClose();
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#0038A8] hover:bg-[#002b80] text-white rounded-xl text-xs font-bold transition-colors shadow-2xs"
                      >
                        <ExternalLink className="w-3.5 h-3.5" /> Ver / Editar
                      </button>

                      <button
                        type="button"
                        onClick={() => handleEliminar(p.id, p.expediente)}
                        className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-xl transition-colors"
                        title="Eliminar proyecto del historial"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Acciones de descarga directa (.docx) */}
                  <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center gap-2 justify-between">
                    <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                      Exportaciones Word (.docx):
                    </span>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleDescargarNorma(p)}
                        disabled={isDownloadingNorma}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-lg bg-slate-50 hover:bg-blue-50 text-slate-700 hover:text-[#0038A8] border border-slate-200 transition-colors disabled:opacity-50"
                      >
                        {isDownloadingNorma ? (
                          <Loader2 className="w-3 h-3 animate-spin text-[#0038A8]" />
                        ) : (
                          <FileText className="w-3 h-3 text-blue-600" />
                        )}
                        Norma Legal (.docx)
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDescargarAdenda(p)}
                        disabled={isDownloadingAdenda}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-lg bg-slate-50 hover:bg-indigo-50 text-slate-700 hover:text-indigo-800 border border-slate-200 transition-colors disabled:opacity-50"
                      >
                        {isDownloadingAdenda ? (
                          <Loader2 className="w-3 h-3 animate-spin text-indigo-700" />
                        ) : (
                          <FileCheck2 className="w-3 h-3 text-indigo-600" />
                        )}
                        Adenda (.docx)
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDescargarCaratula(p)}
                        disabled={isDownloadingCaratula}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-lg bg-slate-50 hover:bg-emerald-50 text-slate-700 hover:text-emerald-800 border border-slate-200 transition-colors disabled:opacity-50"
                      >
                        {isDownloadingCaratula ? (
                          <Loader2 className="w-3 h-3 animate-spin text-emerald-700" />
                        ) : (
                          <FileSpreadsheet className="w-3 h-3 text-emerald-600" />
                        )}
                        Carátula (.docx)
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* PIE DEL MODAL */}
        <div className="px-6 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-xs text-slate-500 shrink-0">
          <span>
            Total de proyectos registrados: <strong>{proyectos.length}</strong>
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 bg-white border border-slate-300 hover:bg-slate-100 rounded-xl font-bold text-slate-700 transition-colors text-xs"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
}
