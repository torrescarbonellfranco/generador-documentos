"use strict";

import JSZip from "jszip";
import { AdendaData, calcularValoresAdenda, escapeXml } from "./adendaGenerator";
import {
  formatearMoneda,
  montoALetras,
  diasALetras,
  formatearPorcentaje,
  formatearFechaCorta,
  formatearFechaTexto,
} from "./formatters";

/**
 * Genera un archivo Word (.docx) oficial para la Carátula de Control de Expediente
 * con las mismas reglas institucionales de tipografía, márgenes, negritas y espaciado uniforme.
 */
export async function generarYDescargarCaratulaDocx(data: AdendaData): Promise<Blob> {
  const calc = calcularValoresAdenda(data);
  const zip = new JSZip();

  // [Content_Types].xml
  zip.file(
    "[Content_Types].xml",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
  <Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>
</Types>`
  );

  // _rels/.rels
  zip.file(
    "_rels/.rels",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`
  );

  // word/_rels/document.xml.rels
  zip.file(
    "word/_rels/document.xml.rels",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`
  );

  // word/styles.xml
  zip.file(
    "word/styles.xml",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:docDefaults>
    <w:rPrDefault>
      <w:rPr>
        <w:rFonts w:ascii="Aptos" w:eastAsia="Aptos" w:hAnsi="Aptos" w:cs="Times New Roman"/>
        <w:sz w:val="22"/>
        <w:szCs w:val="22"/>
      </w:rPr>
    </w:rPrDefault>
    <w:pPrDefault>
      <w:pPr>
        <w:spacing w:before="0" w:after="240" w:line="360" w:lineRule="auto"/>
      </w:pPr>
    </w:pPrDefault>
  </w:docDefaults>
</w:styles>`
  );

  const expLimpio = escapeXml(
    data.expediente ||
      (data.expedienteNumero
        ? `OE ${data.expedienteNumero}-M-${data.expedienteAnio || new Date().getFullYear()}`
        : "S/N")
  );
  const alcLimpio = escapeXml(data.alcance || "0");
  const obraLimpia = escapeXml(data.obra || "SIN ESPECIFICAR");
  const empresaLimpia = escapeXml(data.empresa || "SIN ESPECIFICAR");
  const cuitLimpio = escapeXml(data.cuit || "-");
  const fechaContratoLimpia = escapeXml(formatearFechaTexto(data.fechaContrato));
  const normaAdjLimpia = escapeXml(data.normaAdj || "-");
  const modalidadLimpia = escapeXml(data.modalidadContrato || data.modalidadContratoTipo || "-");

  const montoOrigFmt = formatearMoneda(calc.montoOrig);
  const montoOrigLtr = montoALetras(calc.montoOrig, true);
  const plazoOrigFmt = `${calc.plazoOrig} días corridos (${diasALetras(calc.plazoOrig)} DÍAS)`;
  const fechaVtoOrigFmt = formatearFechaCorta(calc.fechaVtoOriginal);

  const montoPrevioFmt = formatearMoneda(calc.estadoPrevio.montoPrevio);
  const plazoPrevioFmt = `${calc.estadoPrevio.plazoPrevioDias} días corridos`;
  const fechaVtoPreviaFmt = formatearFechaCorta(calc.estadoPrevio.fechaVtoPrevia);

  const varVolFmt = `${calc.varVolPesos < 0 ? "-" : "+"}${formatearMoneda(Math.abs(calc.varVolPesos))}`;
  const incPorcFmt = formatearPorcentaje(calc.porcentajeVar);
  const ampFmt = calc.diasAmp > 0 ? `+${calc.diasAmp} días corridos` : "Sin ampliación";
  const garantiaFmt = calc.garantia > 0 ? formatearMoneda(calc.garantia) : "No aplica";

  const montoPostFmt = formatearMoneda(calc.montoPostVariacion);
  const montoPostLtr = montoALetras(calc.montoPostVariacion, true);
  const plazoPostFmt = `${calc.plazoPostVariacion} días corridos (${diasALetras(calc.plazoPostVariacion)} DÍAS)`;
  const fechaVtoNuevaFmt = formatearFechaCorta(data.fechaVtoNueva || calc.fechaVtoNuevaCalculada);

  // Filas de antecedentes si existen
  let antecedentesXml = "";
  if (data.variacionesAnteriores && data.variacionesAnteriores.length > 0) {
    antecedentesXml = `
      <w:p><w:pPr><w:jc w:val="left"/><w:spacing w:before="0" w:after="120" w:line="360" w:lineRule="auto"/></w:pPr>
        <w:r><w:rPr><w:b/><w:bCs/><w:sz w:val="20"/><w:szCs w:val="20"/></w:rPr><w:t>ANTECEDENTES DE ALTERACIONES REGISTRADAS:</w:t></w:r>
      </w:p>
    `;
    data.variacionesAnteriores.forEach((v, idx) => {
      const nro = escapeXml(v.nroVariacion || `Alteración ${idx + 1}`);
      const tipo = escapeXml(v.tipoAlteracion || "-");
      const norma = escapeXml(v.normaLegal || "-");
      const varTxt = v.diasAmpliacion
        ? `+${v.diasAmpliacion} días`
        : v.montoAumento
        ? `+${formatearMoneda(v.montoAumento)}`
        : v.montoDisminucion
        ? `-${formatearMoneda(v.montoDisminucion)}`
        : "-";
      antecedentesXml += `
        <w:p><w:pPr><w:jc w:val="left"/><w:spacing w:before="0" w:after="80" w:line="360" w:lineRule="auto"/><w:ind w:left="400"/></w:pPr>
          <w:r><w:rPr><w:sz w:val="18"/><w:szCs w:val="18"/></w:rPr><w:t>• ${nro}: ${tipo} | Norma: ${norma} | Efecto: ${escapeXml(varTxt)}</w:t></w:r>
        </w:p>
      `;
    });
  }

  const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
    <!-- ENCABEZADO INSTITUCIONAL -->
    <w:p><w:pPr><w:jc w:val="center"/><w:spacing w:before="0" w:after="60" w:line="360" w:lineRule="auto"/></w:pPr>
      <w:r><w:rPr><w:b/><w:bCs/><w:sz w:val="26"/><w:szCs w:val="26"/></w:rPr><w:t>MUNICIPALIDAD DE NEUQUÉN</w:t></w:r>
    </w:p>
    <w:p><w:pPr><w:jc w:val="center"/><w:spacing w:before="0" w:after="60" w:line="360" w:lineRule="auto"/></w:pPr>
      <w:r><w:rPr><w:sz w:val="20"/><w:szCs w:val="20"/></w:rPr><w:t>Secretaría de Infraestructura y Planeamiento Urbano</w:t></w:r>
    </w:p>
    <w:p><w:pPr><w:jc w:val="center"/><w:spacing w:before="0" w:after="200" w:line="360" w:lineRule="auto"/></w:pPr>
      <w:r><w:rPr><w:sz w:val="18"/><w:szCs w:val="18"/></w:rPr><w:t>Subsecretaría de Gestión de Contrataciones de Obras Públicas</w:t></w:r>
    </w:p>

    <!-- TÍTULO DE CARÁTULA -->
    <w:p><w:pPr><w:jc w:val="center"/><w:spacing w:before="0" w:after="240" w:line="360" w:lineRule="auto"/></w:pPr>
      <w:r><w:rPr><w:b/><w:bCs/><w:sz w:val="28"/><w:szCs w:val="28"/><w:u w:val="single"/></w:rPr><w:t>CARÁTULA DE CONTROL DE EXPEDIENTE</w:t></w:r>
    </w:p>

    <!-- BLOQUE 1: IDENTIFICACIÓN PRINCIPAL -->
    <w:p><w:pPr><w:jc w:val="both"/><w:spacing w:before="0" w:after="120" w:line="360" w:lineRule="auto"/></w:pPr>
      <w:r><w:rPr><w:b/><w:bCs/></w:rPr><w:t>EXPEDIENTE: </w:t></w:r>
      <w:r><w:t>${expLimpio} - Alcance ${alcLimpio}</w:t></w:r>
    </w:p>
    <w:p><w:pPr><w:jc w:val="both"/><w:spacing w:before="0" w:after="120" w:line="360" w:lineRule="auto"/></w:pPr>
      <w:r><w:rPr><w:b/><w:bCs/></w:rPr><w:t>OBRA: </w:t></w:r>
      <w:r><w:rPr><w:b/><w:bCs/></w:rPr><w:t>${obraLimpia}</w:t></w:r>
    </w:p>
    <w:p><w:pPr><w:jc w:val="both"/><w:spacing w:before="0" w:after="120" w:line="360" w:lineRule="auto"/></w:pPr>
      <w:r><w:rPr><w:b/><w:bCs/></w:rPr><w:t>EMPRESA CONTRATISTA: </w:t></w:r>
      <w:r><w:rPr><w:b/><w:bCs/></w:rPr><w:t>${empresaLimpia}</w:t></w:r>
      <w:r><w:t> (CUIT: ${cuitLimpio})</w:t></w:r>
    </w:p>
    <w:p><w:pPr><w:jc w:val="both"/><w:spacing w:before="0" w:after="240" w:line="360" w:lineRule="auto"/></w:pPr>
      <w:r><w:rPr><w:b/><w:bCs/></w:rPr><w:t>CONTRATO ORIGINAL: </w:t></w:r>
      <w:r><w:t>Firma: ${fechaContratoLimpia} | Adjudicación: ${normaAdjLimpia} | Modalidad: ${modalidadLimpia}</w:t></w:r>
    </w:p>

    <!-- BLOQUE 2: VALORES ORIGINALES VS ESTADO PREVIO -->
    <w:p><w:pPr><w:jc w:val="both"/><w:spacing w:before="0" w:after="120" w:line="360" w:lineRule="auto"/></w:pPr>
      <w:r><w:rPr><w:b/><w:bCs/></w:rPr><w:t>MONTO ORIGINAL: </w:t></w:r>
      <w:r><w:rPr><w:b/><w:bCs/></w:rPr><w:t>${montoOrigFmt}</w:t></w:r>
      <w:r><w:t> (PESOS ${montoOrigLtr})</w:t></w:r>
    </w:p>
    <w:p><w:pPr><w:jc w:val="both"/><w:spacing w:before="0" w:after="120" w:line="360" w:lineRule="auto"/></w:pPr>
      <w:r><w:rPr><w:b/><w:bCs/></w:rPr><w:t>PLAZO ORIGINAL: </w:t></w:r>
      <w:r><w:t>${plazoOrigFmt} | Vencimiento: ${fechaVtoOrigFmt}</w:t></w:r>
    </w:p>
    <w:p><w:pPr><w:jc w:val="both"/><w:spacing w:before="0" w:after="240" w:line="360" w:lineRule="auto"/></w:pPr>
      <w:r><w:rPr><w:b/><w:bCs/></w:rPr><w:t>ESTADO ACTUALIZADO PREVIO: </w:t></w:r>
      <w:r><w:rPr><w:b/><w:bCs/></w:rPr><w:t>${montoPrevioFmt}</w:t></w:r>
      <w:r><w:t> | Plazo Previo: ${plazoPrevioFmt} | Vto Previo: ${fechaVtoPreviaFmt}</w:t></w:r>
    </w:p>

    ${antecedentesXml}

    <!-- BLOQUE 3: ALTERACIÓN ACTUAL EN TRÁMITE -->
    <w:p><w:pPr><w:jc w:val="both"/><w:spacing w:before="0" w:after="120" w:line="360" w:lineRule="auto"/></w:pPr>
      <w:r><w:rPr><w:b/><w:bCs/></w:rPr><w:t>ALTERACIÓN A TRAMITAR: </w:t></w:r>
      <w:r><w:t>${escapeXml(data.tipoAlteracion)} (${escapeXml(data.modalidad)})</w:t></w:r>
    </w:p>
    <w:p><w:pPr><w:jc w:val="both"/><w:spacing w:before="0" w:after="120" w:line="360" w:lineRule="auto"/></w:pPr>
      <w:r><w:rPr><w:b/><w:bCs/></w:rPr><w:t>VARIACIÓN DE VOLUMEN: </w:t></w:r>
      <w:r><w:rPr><w:b/><w:bCs/></w:rPr><w:t>${varVolFmt}</w:t></w:r>
      <w:r><w:t> | Incidencia: </w:t></w:r>
      <w:r><w:rPr><w:b/><w:bCs/></w:rPr><w:t>${incPorcFmt}</w:t></w:r>
    </w:p>
    <w:p><w:pPr><w:jc w:val="both"/><w:spacing w:before="0" w:after="120" w:line="360" w:lineRule="auto"/></w:pPr>
      <w:r><w:rPr><w:b/><w:bCs/></w:rPr><w:t>AMPLIACIÓN DE PLAZO: </w:t></w:r>
      <w:r><w:t>${ampFmt} | Póliza de Garantía (5%): </w:t></w:r>
      <w:r><w:rPr><w:b/><w:bCs/></w:rPr><w:t>${garantiaFmt}</w:t></w:r>
    </w:p>

    <!-- BLOQUE 4: TOTALES RESULTANTES DEFINITIVOS -->
    <w:p><w:pPr><w:jc w:val="both"/><w:spacing w:before="0" w:after="120" w:line="360" w:lineRule="auto"/></w:pPr>
      <w:r><w:rPr><w:b/><w:bCs/></w:rPr><w:t>NUEVO MONTO CONTRACTUAL: </w:t></w:r>
      <w:r><w:rPr><w:b/><w:bCs/></w:rPr><w:t>${montoPostFmt}</w:t></w:r>
      <w:r><w:t> (PESOS ${montoPostLtr})</w:t></w:r>
    </w:p>
    <w:p><w:pPr><w:jc w:val="both"/><w:spacing w:before="0" w:after="120" w:line="360" w:lineRule="auto"/></w:pPr>
      <w:r><w:rPr><w:b/><w:bCs/></w:rPr><w:t>NUEVO PLAZO TOTAL ACUMULADO: </w:t></w:r>
      <w:r><w:t>${plazoPostFmt}</w:t></w:r>
    </w:p>
    <w:p><w:pPr><w:jc w:val="both"/><w:spacing w:before="0" w:after="280" w:line="360" w:lineRule="auto"/></w:pPr>
      <w:r><w:rPr><w:b/><w:bCs/></w:rPr><w:t>NUEVA FECHA DE VENCIMIENTO CONTRACTUAL: </w:t></w:r>
      <w:r><w:t>${fechaVtoNuevaFmt}</w:t></w:r>
    </w:p>

    <!-- FIRMA / RESPONSABLE -->
    <w:p><w:pPr><w:jc w:val="center"/><w:spacing w:before="300" w:after="60" w:line="360" w:lineRule="auto"/></w:pPr>
      <w:r><w:rPr><w:b/><w:bCs/></w:rPr><w:t>ÁREA DE ALTERACIONES CONTRACTUALES</w:t></w:r>
    </w:p>
    <w:p><w:pPr><w:jc w:val="center"/><w:spacing w:before="0" w:after="240" w:line="360" w:lineRule="auto"/></w:pPr>
      <w:r><w:rPr><w:sz w:val="18"/><w:szCs w:val="18"/></w:rPr><w:t>Subsecretaría de Gestión de Contrataciones de Obras Públicas - Municipalidad de Neuquén</w:t></w:r>
    </w:p>

    <!-- SECCIÓN CON MÁRGENES ESTÁNDAR A4 -->
    <w:sectPr>
      <w:pgSz w:w="11906" w:h="16838"/>
      <w:pgMar w:top="1417" w:right="1417" w:bottom="1417" w:left="1417" w:header="708" w:footer="708" w:gutter="0"/>
    </w:sectPr>
  </w:body>
</w:document>`;

  zip.file("word/document.xml", documentXml);

  const blob = await zip.generateAsync({
    type: "blob",
    mimeType:
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  });

  const fileName = `Caratula - Expediente ${expLimpio.replace(/[^\w-]/g, "_")} - Alcance ${alcLimpio}.docx`;

  if (typeof window !== "undefined") {
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  return blob;
}
