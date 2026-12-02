param(
  [Parameter(Mandatory=$true)][string]$SheetPath,
  [Parameter(Mandatory=$true)][string]$OutDir,
  [Parameter(Mandatory=$true)][string[]]$Names,
  [switch]$KeyInterior
)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
New-Item -ItemType Directory -Force -Path $OutDir | Out-Null

Add-Type -ReferencedAssemblies System.Drawing -TypeDefinition @'
using System;
using System.Drawing;
using System.Drawing.Imaging;
using System.Runtime.InteropServices;

public static class MagentaSlicer {
  public static void Slice3x3(string srcPath, string outDir, string[] names, bool keyInterior) {
    using (var src = new Bitmap(srcPath)) {
      int cw = src.Width / 3;
      int ch = src.Height / 3;
      for (int idx = 0; idx < 9 && idx < names.Length; idx++) {
        int r = idx / 3;
        int c = idx % 3;
        int sx = c * cw;
        int sy = r * ch;
        int w = (c == 2) ? (src.Width - sx) : cw;
        int h = (r == 2) ? (src.Height - sy) : ch;

        using (var cell = new Bitmap(w, h, PixelFormat.Format32bppArgb)) {
          using (var g = Graphics.FromImage(cell)) {
            g.DrawImage(src, new Rectangle(0, 0, w, h), new Rectangle(sx, sy, w, h), GraphicsUnit.Pixel);
          }
          var bd = cell.LockBits(new Rectangle(0, 0, w, h), ImageLockMode.ReadWrite, PixelFormat.Format32bppArgb);
          byte[] px = new byte[bd.Stride * h];
          Marshal.Copy(bd.Scan0, px, 0, px.Length);

          bool[] bg = new bool[w * h];
          int[] q = new int[w * h];
          int head = 0, tail = 0;
          Func<int, bool> isMag = (p) => {
            int x = p % w, y = p / w;
            int off = y * bd.Stride + x * 4;
            int b = px[off], g = px[off + 1], rr = px[off + 2];
            int minRB = Math.Min(rr, b);
            return (minRB - g) >= 75 && rr >= 150 && b >= 150;
          };
          Action<int> enq = (p) => {
            if (!bg[p] && isMag(p)) { bg[p] = true; q[tail++] = p; }
          };
          for (int x = 0; x < w; x++) { enq(x); enq((h - 1) * w + x); }
          for (int y = 0; y < h; y++) { enq(y * w); enq(y * w + (w - 1)); }

          while (head < tail) {
            int p = q[head++];
            int x = p % w, y = p / w;
            if (x > 0) enq(p - 1);
            if (x + 1 < w) enq(p + 1);
            if (y > 0) enq(p - w);
            if (y + 1 < h) enq(p + w);
          }

          if (keyInterior) {
            for (int p = 0; p < w * h; p++) {
              if (!bg[p]) {
                int x = p % w, y = p / w;
                int off = y * bd.Stride + x * 4;
                if (px[off + 2] >= 235 && px[off + 1] <= 20 && px[off] >= 235) {
                  bg[p] = true;
                }
              }
            }
          }

          int minX = w, minY = h, maxX = -1, maxY = -1;
          for (int y = 0; y < h; y++) {
            for (int x = 0; x < w; x++) {
              int p = y * w + x;
              int off = y * bd.Stride + x * 4;
              if (bg[p]) {
                px[off] = 0; px[off + 1] = 0; px[off + 2] = 0; px[off + 3] = 0;
              } else {
                bool nearBg = (x > 0 && bg[p - 1]) || (x + 1 < w && bg[p + 1]) || (y > 0 && bg[p - w]) || (y + 1 < h && bg[p + w]);
                if (nearBg) {
                  int b = px[off], g = px[off + 1], rr = px[off + 2];
                  int spill = Math.Min(rr, b) - g;
                  if (spill > 35) {
                    int alpha = Math.Max(0, 255 - spill * 2);
                    px[off + 3] = (byte)alpha;
                    px[off] = (byte)Math.Min(b, g + 20);
                    px[off + 2] = (byte)Math.Min(rr, g + 20);
                  }
                }
                if (px[off + 3] > 12) {
                  if (x < minX) minX = x;
                  if (y < minY) minY = y;
                  if (x > maxX) maxX = x;
                  if (y > maxY) maxY = y;
                }
              }
            }
          }
          Marshal.Copy(px, 0, bd.Scan0, px.Length);
          cell.UnlockBits(bd);

          if (maxX >= minX && maxY >= minY) {
            int pad = 6;
            int tx = Math.Max(0, minX - pad);
            int ty = Math.Max(0, minY - pad);
            int tw = Math.Min(w - tx, (maxX - minX + 1) + pad * 2);
            int th = Math.Min(h - ty, (maxY - minY + 1) + pad * 2);
            using (var cropped = cell.Clone(new Rectangle(tx, ty, tw, th), PixelFormat.Format32bppArgb)) {
              string outFile = System.IO.Path.Combine(outDir, names[idx] + ".png");
              cropped.Save(outFile, ImageFormat.Png);
              Console.WriteLine(outFile + " " + tw + "x" + th);
            }
          }
        }
      }
    }
  }
}
'@

[MagentaSlicer]::Slice3x3($SheetPath, $OutDir, $Names, $KeyInterior.IsPresent)
