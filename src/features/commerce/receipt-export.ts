import { Platform } from "react-native";
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import * as FileSystem from "expo-file-system/legacy";
import type { AppOrder } from "./app-orders";
import { appReceiptHtml } from "./app-receipt";
import { receiptLabel } from "./customer-reference";

export function receiptWindow(): Window | null {
  if (Platform.OS !== "web" || typeof window === "undefined") return null;
  const page = window.open("", "_blank");
  if (page) {
    page.opener = null;
    page.document.title = "Preparing Cake City receipt";
  }
  return page;
}

export async function downloadReceipt(
  order: AppOrder,
  page: Window | null = null,
) {
  const html = appReceiptHtml(order);
  const filename = `Cake-City-Receipt-${receiptLabel(order)
    .replace(/^…/, "")
    .replace(/[^a-zA-Z0-9_-]/g, "-")}.pdf`;
  if (Platform.OS === "web") {
    if (!page || page.closed)
      throw new Error(
        "Allow pop-ups to open your receipt, then choose Save as PDF.",
      );
    page.document.open();
    page.document.write(html);
    page.document.close();
    page.document.title = filename.replace(/\.pdf$/, "");
    const toolbar = page.document.createElement("div");
    toolbar.className = "download-actions";
    const button = page.document.createElement("button");
    button.textContent = "Download PDF / Print";
    button.onclick = () => page.print();
    toolbar.append(button);
    page.document.body.prepend(toolbar);
    return "Your receipt is open. Choose Download PDF / Print, then Save as PDF.";
  }
  const pdf = await Print.printToFileAsync({ html });
  try {
    if (Platform.OS === "android") {
      const permission =
        await FileSystem.StorageAccessFramework.requestDirectoryPermissionsAsync();
      if (!permission.granted)
        return "Receipt not saved. Choose Download receipt PDF to select a folder.";
      const destination =
        await FileSystem.StorageAccessFramework.createFileAsync(
          permission.directoryUri,
          filename,
          "application/pdf",
        );
      const bytes = await FileSystem.readAsStringAsync(pdf.uri, {
        encoding: FileSystem.EncodingType.Base64,
      });
      await FileSystem.writeAsStringAsync(destination, bytes, {
        encoding: FileSystem.EncodingType.Base64,
      });
      return "Receipt saved to your chosen folder.";
    }
    if (!(await Sharing.isAvailableAsync()))
      throw new Error("File saving is unavailable on this device.");
    const namedUri =
      (FileSystem.cacheDirectory ??
        pdf.uri.slice(0, pdf.uri.lastIndexOf("/") + 1)) + filename;
    await FileSystem.copyAsync({ from: pdf.uri, to: namedUri });
    try {
      await Sharing.shareAsync(namedUri, {
        mimeType: "application/pdf",
        UTI: "com.adobe.pdf",
        dialogTitle: "Save Cake City receipt",
      });
    } finally {
      await FileSystem.deleteAsync(namedUri, { idempotent: true }).catch(
        () => undefined,
      );
    }
    return "Choose Save to Files in the share sheet to keep your receipt.";
  } finally {
    await FileSystem.deleteAsync(pdf.uri, { idempotent: true }).catch(
      () => undefined,
    );
  }
}
