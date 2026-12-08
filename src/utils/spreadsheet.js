function parseCsvText(text) {
  const rows = [];
  let row = [];
  let cell = '';
  let quoted = false;
  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];
    if (quoted) {
      if (character === '"' && text[index + 1] === '"') {
        cell += '"';
        index += 1;
      } else if (character === '"') {
        quoted = false;
      } else {
        cell += character;
      }
    } else if (character === '"' && cell.length === 0) {
      quoted = true;
    } else if (character === ',') {
      row.push(cell);
      cell = '';
    } else if (character === '\n' || character === '\r') {
      if (character === '\r' && text[index + 1] === '\n') index += 1;
      row.push(cell);
      if (row.some(value => value !== '')) rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += character;
    }
  }
  row.push(cell);
  if (row.some(value => value !== '')) rows.push(row);
  if (!rows.length) return [];
  const headers = rows[0].map(value => value.replace(/^\uFEFF/, '').trim());
  return rows.slice(1).map(values => Object.fromEntries(headers.map((header, index) => [header, values[index] ?? ''])));
}

function parseXml(xml, fileName) {
  const document = new DOMParser().parseFromString(xml, 'application/xml');
  if (document.getElementsByTagName('parsererror').length) throw new Error(`Invalid XML in ${fileName}`);
  return document;
}

function normalizeWorkbookPath(target) {
  const parts = target.startsWith('/') ? [] : ['xl'];
  target.split('/').forEach(part => {
    if (!part || part === '.') return;
    if (part === '..') parts.pop();
    else parts.push(part);
  });
  return parts.join('/');
}

function columnIndex(reference) {
  const letters = reference.match(/^[A-Z]+/i)?.[0]?.toUpperCase() || '';
  return [...letters].reduce((value, letter) => value * 26 + letter.charCodeAt(0) - 64, 0) - 1;
}

async function parseXlsx(file) {
  const { strFromU8, unzipSync } = await import('fflate');
  const files = unzipSync(new Uint8Array(await file.arrayBuffer()));
  const readXml = path => {
    if (!files[path]) throw new Error(`Workbook is missing ${path}`);
    return parseXml(strFromU8(files[path]), path);
  };
  const workbook = readXml('xl/workbook.xml');
  const firstSheet = workbook.getElementsByTagName('sheet')[0];
  if (!firstSheet) throw new Error('Workbook contains no worksheets');
  const relationshipId = firstSheet.getAttribute('r:id') || firstSheet.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id');
  const relations = readXml('xl/_rels/workbook.xml.rels');
  const relation = [...relations.getElementsByTagName('Relationship')].find(item => item.getAttribute('Id') === relationshipId);
  if (!relation) throw new Error('Unable to locate the first worksheet');
  const sheetPath = normalizeWorkbookPath(relation.getAttribute('Target'));
  const sheet = readXml(sheetPath);
  const sharedStrings = files['xl/sharedStrings.xml']
    ? [...readXml('xl/sharedStrings.xml').getElementsByTagName('si')].map(item => item.textContent || '')
    : [];
  const rows = [...sheet.getElementsByTagName('row')].map(xmlRow => {
    const values = [];
    [...xmlRow.getElementsByTagName('c')].forEach(cell => {
      const index = columnIndex(cell.getAttribute('r') || '');
      const type = cell.getAttribute('t');
      const valueNode = cell.getElementsByTagName('v')[0];
      const inlineNode = cell.getElementsByTagName('is')[0];
      const raw = valueNode?.textContent ?? inlineNode?.textContent ?? '';
      values[index] = type === 's' ? sharedStrings[Number(raw)] ?? '' : type === 'b' ? raw === '1' : raw;
    });
    return values;
  }).filter(values => values.length);
  if (!rows.length) return [];
  const headers = rows[0].map(value => String(value ?? '').trim());
  return rows.slice(1).map(values => Object.fromEntries(headers.map((header, index) => [header, values[index] ?? ''])));
}

export async function readSpreadsheetRows(file) {
  const extension = file.name.split('.').pop()?.toLowerCase();
  if (extension === 'csv') return parseCsvText(await file.text());
  if (['xlsx', 'xls'].includes(extension)) return parseXlsx(file);
  throw new Error('Select a CSV, XLSX, or XLS inventory file.');
}
