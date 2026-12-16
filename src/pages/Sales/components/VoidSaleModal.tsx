import { Modal } from "../../../components/ui/modal";
import Button from "../../../components/ui/button/Button";
import { VoidCartIcon } from "../../../icons";
import type { Sale } from "../../../types";
import { formatTaxLabel } from "../../../utils/tax";

interface VoidSaleModalProps {
  isOpen: boolean;
  sale: Sale | null;
  customerName: string;
  sellerName: string;
  onClose: () => void;
  onConfirm: () => void;
  loading?: boolean;
}

const paymentLabels: Record<string, string> = {
  efectivo: "Efectivo",
  transferencia: "Transferencia",
  tarjeta: "Tarjeta",
};

// ISO strings with Z suffix are parsed as UTC; toLocaleDateString converts to browser's local timezone
function formatDate(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleDateString("es-MX", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function toNumber(value: number | string | undefined): number {
  if (value === undefined || value === null) return 0;
  return typeof value === "string" ? parseFloat(value) : value;
}

export default function VoidSaleModal({
  isOpen,
  sale,
  customerName,
  sellerName,
  onClose,
  onConfirm,
  loading = false,
}: VoidSaleModalProps) {
  if (!sale) return null;

  const tax = toNumber(sale.tax_amount);
  const total = toNumber(sale.total_amount);
  const subtotal = total - tax;
  const itemsCount = sale.items.reduce((s, i) => s + i.quantity, 0);

  return (
    <Modal isOpen={isOpen} onClose={onClose} className="max-w-2xl p-6 sm:p-8">
      <div className="mb-4">
        <h2 className="text-xl font-semibold text-gray-800 dark:text-white/90">
          Anular Venta #{sale.id}
        </h2>
        <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
          Revisa los detalles antes de confirmar la anulación
        </p>
      </div>

      {/* Inventory restoration warning */}
      <div className="mb-6 flex items-start gap-3 rounded-lg border border-error-200 bg-error-50 p-3 dark:border-error-800 dark:bg-error-900/20">
        <VoidCartIcon className="mt-0.5 size-5 shrink-0 text-error-500" />
        <p className="text-sm text-error-700 dark:text-error-400">
          Se restaurará el inventario de los {itemsCount} producto
          {itemsCount !== 1 ? "s" : ""} de esta venta. La venta quedará
          marcada como <span className="font-semibold">Cancelada</span> y no
          podrá anularse de nuevo.
        </p>
      </div>

      {/* Sale info */}
      <div className="grid grid-cols-2 gap-4 mb-6 text-sm">
        <div>
          <span className="text-gray-500 dark:text-gray-400">Cliente</span>
          <p className="font-medium text-gray-800 dark:text-white/90 mt-0.5">
            {customerName}
          </p>
        </div>
        <div>
          <span className="text-gray-500 dark:text-gray-400">Almacén</span>
          <p className="font-medium text-gray-800 dark:text-white/90 mt-0.5">
            {sale.warehouse_name ?? "Sin almacén"}
          </p>
        </div>
        <div>
          <span className="text-gray-500 dark:text-gray-400">Vendedor</span>
          <p className="font-medium text-gray-800 dark:text-white/90 mt-0.5">
            {sellerName}
          </p>
        </div>
        <div>
          <span className="text-gray-500 dark:text-gray-400">Método de pago</span>
          <p className="font-medium text-gray-800 dark:text-white/90 mt-0.5">
            {paymentLabels[sale.payment_method] ?? sale.payment_method}
          </p>
        </div>
        <div>
          <span className="text-gray-500 dark:text-gray-400">Fecha</span>
          <p className="font-medium text-gray-800 dark:text-white/90 mt-0.5">
            {formatDate(sale.sale_date)}
          </p>
        </div>
        <div>
          <span className="text-gray-500 dark:text-gray-400">Artículos</span>
          <p className="font-medium text-gray-800 dark:text-white/90 mt-0.5">
            {itemsCount} producto{itemsCount !== 1 ? "s" : ""}
          </p>
        </div>
        {sale.notes && (
          <div className="col-span-2">
            <span className="text-gray-500 dark:text-gray-400">Notas</span>
            <p className="font-medium text-gray-800 dark:text-white/90 mt-0.5 whitespace-pre-wrap break-words">
              {sale.notes}
            </p>
          </div>
        )}
      </div>

      {/* Items table */}
      <div className="mb-6">
        <h3 className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-3">
          Artículos
        </h3>
        <div className="overflow-hidden rounded-lg border border-gray-200 dark:border-gray-700">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 dark:bg-gray-800/50">
              <tr>
                <th className="text-left px-4 py-3 font-medium text-gray-500 dark:text-gray-400">
                  Producto
                </th>
                <th className="text-center px-2 py-3 font-medium text-gray-500 dark:text-gray-400 w-16">
                  Cant.
                </th>
                <th className="text-right px-2 py-3 font-medium text-gray-500 dark:text-gray-400 w-24">
                  P.Unit.
                </th>
                <th className="text-right px-2 py-3 font-medium text-gray-500 dark:text-gray-400 w-24">
                  Descuento
                </th>
                <th className="text-right px-2 py-3 font-medium text-gray-500 dark:text-gray-400 w-28">
                  Total
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
              {sale.items.map((item) => {
                const price = toNumber(item.unit_price);
                const discount = toNumber(item.discount);
                const lineTotal = toNumber(item.total_price);
                return (
                  <tr key={item.id} className="bg-white dark:bg-gray-900/30">
                    <td className="px-4 py-3 text-gray-800 dark:text-white/90 break-words">
                      {item.product_name}
                    </td>
                    <td className="px-2 py-3 text-center text-gray-800 dark:text-white/90">
                      {item.quantity}
                    </td>
                    <td className="px-2 py-3 text-right text-gray-800 dark:text-white/90">
                      Bs{price.toFixed(2)}
                    </td>
                    <td className="px-2 py-3 text-right text-gray-500 dark:text-gray-400">
                      {discount > 0 ? `-Bs${discount.toFixed(2)}` : "-"}
                    </td>
                    <td className="px-2 py-3 text-right font-medium text-gray-800 dark:text-white/90">
                      Bs{lineTotal.toFixed(2)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Totals */}
      <div className="border-t border-gray-200 dark:border-gray-700 pt-4 space-y-2">
        <div className="flex justify-between text-sm text-gray-500 dark:text-gray-400">
          <span>Subtotal</span>
          <span>Bs{subtotal.toFixed(2)}</span>
        </div>
        <div className="flex justify-between text-sm text-gray-500 dark:text-gray-400">
          <span>{formatTaxLabel()}</span>
          <span>Bs{tax.toFixed(2)}</span>
        </div>
        <div className="flex justify-between text-lg font-bold text-gray-800 dark:text-white/90 pt-2 border-t border-gray-200 dark:border-gray-700">
          <span>Total</span>
          <span>Bs{total.toFixed(2)}</span>
        </div>
      </div>

      {/* Actions */}
      <div className="flex gap-3 mt-6">
        <Button
          variant="outline"
          size="sm"
          className="flex-1"
          onClick={onClose}
          disabled={loading}
        >
          Volver
        </Button>
        <Button
          variant="danger"
          size="sm"
          className="flex-1"
          onClick={onConfirm}
          disabled={loading}
        >
          {loading ? (
            <span className="flex items-center justify-center gap-2">
              <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />

              </svg>
              Anulando...
            </span>
          ) : (
            "Confirmar Anulación"
          )}
        </Button>
      </div>
    </Modal>
  );
}
