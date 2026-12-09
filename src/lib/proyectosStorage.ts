"use strict";

import { useState, useEffect, useCallback } from "react";
import { AdendaData } from "./adendaGenerator";

export interface ProyectoGuardado {
  id: string;
  expediente: string; // ej. "OE 6741-M-2024 - Alcance 0"
  obra: string;
  empresa: string;
  tipoNorma: "DECRETO" | "RESOLUCION";
  datosFormulario: AdendaData;
  contenidoNorma?: {
    visto?: string;
    considerandos?: string[];
    articulos?: string[];
    [key: string]: any;
  };
  contenidoAdenda?: {
    considerandos?: string[];
    clausulas?: string[];
    [key: string]: any;
  };
  datosCaratula?: {
    areaEmisora?: string;
    observaciones?: string;
    [key: string]: any;
  };
  updatedAt: string; // ISO String
}

export const STORAGE_KEY_PROYECTOS = "sigac_proyectos_guardados_v1";

/**
 * Obtiene la lista completa de proyectos guardados desde localStorage
 */
export function getProyectosLocalStorage(): ProyectoGuardado[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY_PROYECTOS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed;
    }
    return [];
  } catch (err) {
    console.error("Error al leer proyectos de localStorage:", err);
    return [];
  }
}

/**
 * Guarda o actualiza un proyecto en localStorage (Upsert por expediente o id)
 */
export function guardarProyectoLocalStorage(
  proyecto: Omit<ProyectoGuardado, "id" | "updatedAt"> & { id?: string }
): ProyectoGuardado {
  const lista = getProyectosLocalStorage();
  const now = new Date().toISOString();

  // Buscar si ya existe por ID o por expediente idéntico normalizado
  const expBuscado = (proyecto.expediente || "").trim().toLowerCase();
  const existingIdx = lista.findIndex(
    (p) =>
      (proyecto.id && p.id === proyecto.id) ||
      (expBuscado && (p.expediente || "").trim().toLowerCase() === expBuscado)
  );

  let guardado: ProyectoGuardado;

  if (existingIdx !== -1) {
    guardado = {
      ...lista[existingIdx],
      ...proyecto,
      id: lista[existingIdx].id,
      updatedAt: now,
    };
    lista[existingIdx] = guardado;
  } else {
    guardado = {
      ...proyecto,
      id: proyecto.id || `proy_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      updatedAt: now,
    };
    lista.unshift(guardado);
  }

  try {
    localStorage.setItem(STORAGE_KEY_PROYECTOS, JSON.stringify(lista));
  } catch (err) {
    console.error("Error al persistir proyecto en localStorage:", err);
    throw new Error(
      "No se pudo guardar en el almacenamiento local. Verifique que no se haya superado la cuota de localStorage."
    );
  }

  return guardado;
}

/**
 * Elimina un proyecto por su ID
 */
export function eliminarProyectoLocalStorage(id: string): boolean {
  const lista = getProyectosLocalStorage();
  const filtrada = lista.filter((p) => p.id !== id);
  if (filtrada.length === lista.length) return false;

  try {
    localStorage.setItem(STORAGE_KEY_PROYECTOS, JSON.stringify(filtrada));
    return true;
  } catch (err) {
    console.error("Error al eliminar proyecto de localStorage:", err);
    return false;
  }
}

/**
 * Exporta todos los proyectos a un archivo .json y dispara la descarga en el navegador
 */
export function exportarRespaldoProyectosJSON(): void {
  const lista = getProyectosLocalStorage();
  const jsonStr = JSON.stringify(
    {
      app: "SIGAC",
      version: "1.0",
      fechaExportacion: new Date().toISOString(),
      totalProyectos: lista.length,
      proyectos: lista,
    },
    null,
    2
  );

  const blob = new Blob([jsonStr], { type: "application/json;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  const fechaHoy = new Date().toISOString().split("T")[0];
  link.href = url;
  link.download = `Respaldo_SIGAC_Proyectos_${fechaHoy}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Importa un respaldo JSON y fusiona o reemplaza en localStorage
 */
export async function importarRespaldoProyectosJSON(
  file: File
): Promise<{ importados: number; total: number }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const text = e.target?.result as string;
        const parsed = JSON.parse(text);

        const proyectosAImportar: ProyectoGuardado[] = Array.isArray(parsed)
          ? parsed
          : Array.isArray(parsed.proyectos)
          ? parsed.proyectos
          : [];

        if (proyectosAImportar.length === 0) {
          throw new Error("El archivo JSON no contiene proyectos válidos.");
        }

        const actuales = getProyectosLocalStorage();
        let agregadosOActualizados = 0;

        for (const p of proyectosAImportar) {
          if (!p.expediente && !p.obra) continue;
          const expNorm = (p.expediente || "").trim().toLowerCase();
          const idx = actuales.findIndex(
            (a) =>
              (p.id && a.id === p.id) ||
              (expNorm && (a.expediente || "").trim().toLowerCase() === expNorm)
          );

          if (idx !== -1) {
            actuales[idx] = { ...actuales[idx], ...p, updatedAt: new Date().toISOString() };
          } else {
            actuales.unshift({
              ...p,
              id: p.id || `proy_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
              updatedAt: p.updatedAt || new Date().toISOString(),
            });
          }
          agregadosOActualizados++;
        }

        localStorage.setItem(STORAGE_KEY_PROYECTOS, JSON.stringify(actuales));
        resolve({ importados: agregadosOActualizados, total: actuales.length });
      } catch (err) {
        reject(err);
      }
    };
    reader.onerror = () => reject(new Error("Error al leer el archivo JSON seleccionado."));
    reader.readAsText(file);
  });
}

/**
 * Hook para gestionar proyectos guardados en componentes React
 */
export function useProyectosGuardados() {
  const [proyectos, setProyectos] = useState<ProyectoGuardado[]>([]);
  const [isCargando, setIsCargando] = useState<boolean>(true);

  const refrescar = useCallback(() => {
    const lista = getProyectosLocalStorage();
    setProyectos(lista);
    setIsCargando(false);
  }, []);

  useEffect(() => {
    refrescar();

    // Escuchar eventos de cambio en storage entre pestañas
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY_PROYECTOS) {
        refrescar();
      }
    };
    window.addEventListener("storage", handleStorageChange);
    return () => window.removeEventListener("storage", handleStorageChange);
  }, [refrescar]);

  const guardar = useCallback(
    (proyecto: Omit<ProyectoGuardado, "id" | "updatedAt"> & { id?: string }) => {
      const guardado = guardarProyectoLocalStorage(proyecto);
      refrescar();
      return guardado;
    },
    [refrescar]
  );

  const eliminar = useCallback(
    (id: string) => {
      const ok = eliminarProyectoLocalStorage(id);
      if (ok) refrescar();
      return ok;
    },
    [refrescar]
  );

  const exportarRespaldo = useCallback(() => {
    exportarRespaldoProyectosJSON();
  }, []);

  const importarRespaldo = useCallback(
    async (file: File) => {
      const res = await importarRespaldoProyectosJSON(file);
      refrescar();
      return res;
    },
    [refrescar]
  );

  return {
    proyectos,
    isCargando,
    guardar,
    eliminar,
    refrescar,
    exportarRespaldo,
    importarRespaldo,
  };
}
