import {outings, reunionValues} from './reunion.mjs';

const encoder = new TextEncoder();
const sheetNS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const officeNS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const packageNS = 'http://schemas.openxmlformats.org/package/2006/relationships';
const xml = value => String(value).toWellFormed()
  .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '')
  .replace(/_x[0-9a-f]{4}_/gi, match => '_x005F_' + match.slice(1))
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\r/g, '&#13;');

function worksheet(rows, widths) {
  const data = rows.map((row, index) => '<row r="' + (index + 1) + '">' + row.map((value, column) => {
    const ref = String.fromCharCode(65 + column) + (index + 1);
    if (value == null || value === '') return '<c r="' + ref + '"/>';
    if (typeof value === 'number') return '<c r="' + ref + '"><v>' + value + '</v></c>';
    return '<c r="' + ref + '" t="inlineStr"><is><t xml:space="preserve">' + xml(value) + '</t></is></c>';
  }).join('') + '</row>').join('');
  const lastColumn = String.fromCharCode(64 + rows[0].length);
  const cols = widths?widths.map((width,i)=>`<col min="${i+1}" max="${i+1}" width="${width}" customWidth="1"/>`).join(''):
    `<col min="1" max="${rows[0].length}" width="22" customWidth="1"/>`;
  return `<worksheet xmlns="${sheetNS}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${cols}</cols><sheetData>${data}</sheetData><autoFilter ref="A1:${lastColumn}${rows.length}"/></worksheet>`;
}

function crc32(bytes) {
  let crc = -1;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  }
  return ~crc;
}

// XLSX uses a ZIP container. Store these small XML parts without compression.
function zip(files) {
  const local = [], central = [];
  let offset = 0, directorySize = 0;
  for (const [path, contents] of Object.entries(files)) {
    const name = encoder.encode(path), data = encoder.encode(contents);
    const header = new DataView(new ArrayBuffer(30));
    header.setUint32(0, 0x04034b50, true);
    header.setUint16(4, 20, true);
    header.setUint16(12, 33, true); // DOS date 1980-01-01
    header.setUint32(14, crc32(data), true);
    header.setUint32(18, data.length, true);
    header.setUint32(22, data.length, true);
    header.setUint16(26, name.length, true);
    const entry = new DataView(new ArrayBuffer(46));
    entry.setUint32(0, 0x02014b50, true);
    entry.setUint16(4, 20, true);
    new Uint8Array(entry.buffer).set(new Uint8Array(header.buffer, 4, 26), 6);
    entry.setUint32(42, offset, true);
    local.push(header.buffer, name, data);
    central.push(entry.buffer, name);
    offset += header.byteLength + name.length + data.length;
    directorySize += entry.byteLength + name.length;
  }
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, central.length / 2, true);
  end.setUint16(10, central.length / 2, true);
  end.setUint32(12, directorySize, true);
  end.setUint32(16, offset, true);
  return new Blob([...local, ...central, end.buffer]);
}

const yesNo = value => ({'0':'No','1':'Yes'})[String(value)] ?? '';
const number = value => /^\d+$/.test(String(value)) ? Number(value) : '';

export function reunionWorkbook(rows, merchRows=[]) {
  const attendees = [['Roster ID','Attendee','T-shirt size','Spouse attending','Spouse name','Spouse T-shirt size',
    'Spouse Sunday outing','Children','Staying both nights','Nanny joining','Arrival date','Arrival time',
    'Departure date','Departure time','Last updated (UTC)']];
  const children = [['Roster ID','Attendee','Child number','Child name','Gender','Age','T-shirt size']];
  const outingLabels = new Map(outings.slice(1));
  for (const row of rows) {
    const values = reunionValues(row, row.details);
    attendees.push([row.id, row.name, values.shirt, yesNo(values.spouse), values.spouseName, values.spouseShirt,
      outingLabels.get(values.outing) ?? values.outing, number(values.children), yesNo(values.bothNights),
      yesNo(values.help), values.arrivalDate, values.arrivalTime, values.departureDate, values.departureTime, row.updated == null ? null : new Date(row.updated).toISOString()]);
    for (let i = 0; i < number(values.children); i++) {
      const child = values.kids?.[i];
      children.push([row.id, row.name, i + 1, child?.name, child?.gender, number(child?.age), child?.shirt]);
    }
  }
  const merch=[['Roster ID','Classmate','Self T-shirt size','Spouse T-shirt','Spouse size','Kids T-shirts','Child 1 size','Child 2 size','Last updated (UTC)']];
  for(const row of merchRows){const m=row.merch||{};merch.push([row.id,row.name,m.shirt,yesNo(m.spouse),m.spouse==='1'?m.spouseShirt:'',number(m.children),Number(m.children)>0?m.kids?.[0]:'',Number(m.children)>1?m.kids?.[1]:'',row.updated==null?null:new Date(row.updated).toISOString()]);}
  return zip({
    '[Content_Types].xml': '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/worksheets/sheet3.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>',
    '_rels/.rels': `<Relationships xmlns="${packageNS}"><Relationship Id="rId1" Type="${officeNS}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    'xl/workbook.xml': `<workbook xmlns="${sheetNS}" xmlns:r="${officeNS}"><bookViews><workbookView/></bookViews><sheets><sheet name="Attendees" sheetId="1" r:id="rId1"/><sheet name="Children" sheetId="2" r:id="rId2"/><sheet name="Additional T-shirts" sheetId="3" r:id="rId3"/></sheets></workbook>`,
    'xl/_rels/workbook.xml.rels': `<Relationships xmlns="${packageNS}"><Relationship Id="rId1" Type="${officeNS}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${officeNS}/worksheet" Target="worksheets/sheet2.xml"/><Relationship Id="rId3" Type="${officeNS}/worksheet" Target="worksheets/sheet3.xml"/></Relationships>`,
    'xl/worksheets/sheet1.xml': worksheet(attendees),
    'xl/worksheets/sheet2.xml': worksheet(children),
    'xl/worksheets/sheet3.xml': worksheet(merch),
  });
}

// Keep pledge amounts numeric and donor-supplied text as literal cells.
export function pledgeWorkbook(rows) {
  return zip({
    '[Content_Types].xml': '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>',
    '_rels/.rels': `<Relationships xmlns="${packageNS}"><Relationship Id="rId1" Type="${officeNS}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    'xl/workbook.xml': `<workbook xmlns="${sheetNS}" xmlns:r="${officeNS}"><bookViews><workbookView/></bookViews><sheets><sheet name="Pledges" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    'xl/_rels/workbook.xml.rels': `<Relationships xmlns="${packageNS}"><Relationship Id="rId1" Type="${officeNS}/worksheet" Target="worksheets/sheet1.xml"/></Relationships>`,
    'xl/worksheets/sheet1.xml': worksheet(rows,[29,30,24,28,30,20]),
  });
}
