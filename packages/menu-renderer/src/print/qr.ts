import QRCode from "qrcode";

/*
 * A QR code as one SVG path in module units
 * (1 unit = 1 module).
 */
export function qrPath(text: string): { size: number; path: string } {
  const code = QRCode.create(text, { errorCorrectionLevel: "M" });
  const size = code.modules.size;
  const cells: string[] = [];

  for (let row = 0; row < size; row += 1) {
    for (let column = 0; column < size; column += 1) {
      if (code.modules.get(row, column)) {
        cells.push(`M${column} ${row}h1v1h-1z`);
      }
    }
  }

  return { size, path: cells.join("") };
}
