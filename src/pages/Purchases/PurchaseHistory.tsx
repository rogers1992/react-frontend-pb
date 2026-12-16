import { useState, useEffect, useCallback, useMemo } from "react";
import { useNavigate } from "react-router";
import PageMeta from "../../components/common/PageMeta";
import PageBreadcrumb from "../../components/common/PageBreadCrumb";
import DataTable from "../../components/common/DataTable";
import type { Column } from "../../components/common/DataTable";
import SearchInput from "../../components/common/SearchInput";
import DatePicker from "../../components/form/date-picker";
import Button from "../../components/ui/button/Button";
import Badge from "../../components/ui/badge/Badge";
import { PlusIcon, EyeIcon, CheckLineIcon, CloseLineIcon, CloseIcon, VoidCartIcon } from "../../icons";
import { useToast } from "../../context/ToastContext";
import { usePermissions } from "../../hooks/usePermissions";
import { purchaseService } from "../../services/purchase.service";
import { supplierService } from "../../services/supplier.service";
import { warehouseService } from "../../services/warehouse.service";
import { userService } from "../../services/user.service";
import { getErrorMessage } from "../../utils/error";
import { toLocalDateString } from "../../utils/date";
import type { Order, Supplier, Warehouse, UserWithRole } from "../../types";
import PurchaseDetailModal from "./components/PurchaseDetailModal";
import VoidOrderModal from "./components/VoidOrderModal";
import ConfirmDialog from "../../components/common/ConfirmDialog";

const statusLabels: Record<string, string> = {
  pending: "Pendiente",
  received: "Recibido",
  cancelled: "Cancelado",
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

function formatCurrency(value: number | string): string {
  const num = typeof value === "string" ? parseFloat(value) : value;
  return `Bs${num.toFixed(2)}`;
}

export default function PurchaseHistory() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const { can } = usePermissions();

  const [orders, setOrders] = useState<Order[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [users, setUsers] = useState<UserWithRole[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [searchInput, setSearchInput] = useState("");
  const [filterWarehouse, setFilterWarehouse] = useState<number | "">("");
  const [filterDateFrom, setFilterDateFrom] = useState("");
  const [filterDateTo, setFilterDateTo] = useState("");

  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [showDetail, setShowDetail] = useState(false);
  const [actionLoading, setActionLoading] = useState<number | null>(null);
  const [voidTarget, setVoidTarget] = useState<Order | null>(null);
  const [cancelTarget, setCancelTarget] = useState<Order | null>(null);
  const [receiveTarget, setReceiveTarget] = useState<Order | null>(null);

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      const [ordersData, suppliersData, warehousesData, usersData] = await Promise.all([
        purchaseService.getAll({ limit: 500 }),
        supplierService.getAll(),
        warehouseService.getAll(0, 100),
        userService.getAll(0, 200),
      ]);
      setOrders(ordersData);
      setSuppliers(suppliersData);
      setWarehouses(warehousesData);
      setUsers(usersData);
    } catch (error) {
      const message = getErrorMessage(error, "Error al cargar las compras.");
      showToast({ type: "error", message });
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const supplierMap = useMemo(() => {
    const map = new Map<number, string>();
    suppliers.forEach((s) => map.set(s.id, s.name));
    return map;
  }, [suppliers]);

  const warehouseMap = useMemo(() => {
    const map = new Map<number, string>();
    warehouses.forEach((w) => map.set(w.id, w.name));
    return map;
  }, [warehouses]);

  const userMap = useMemo(() => {
    const map = new Map<number, string>();
    users.forEach((u) => {
      map.set(u.id, `${u.first_name} ${u.last_name}`);
    });
    return map;
  }, [users]);

  const hasActiveFilters = filterWarehouse !== "" || filterDateFrom !== "" || filterDateTo !== "" || statusFilter !== "all";

  const activeFilterCount = [
    statusFilter !== "all",
    filterWarehouse !== "",
    filterDateFrom !== "",
    filterDateTo !== "",
    searchInput.trim() !== "",
  ].filter(Boolean).length;

  const filteredOrders = useMemo(() => {
    let result = orders;

    if (statusFilter !== "all") {
      result = result.filter((order) => order.status === statusFilter);
    }

    if (filterWarehouse !== "") {
      result = result.filter((order) => order.warehouse_id === filterWarehouse);
    }

    if (filterDateFrom !== "") {
      result = result.filter((order) => {
        const orderDate = toLocalDateString(order.order_date);
        return orderDate >= filterDateFrom;
      });
    }

    if (filterDateTo !== "") {
      result = result.filter((order) => {
        const orderDate = toLocalDateString(order.order_date);
        return orderDate <= filterDateTo;
      });
    }

    if (searchInput.trim()) {
      const query = searchInput.toLowerCase();
      result = result.filter((order) => {
        const supplierName = (supplierMap.get(order.supplier_id) ?? "").toLowerCase();
        const orderId = String(order.id);
        const productNames = order.items.map((i) => i.product_name.toLowerCase()).join(" ");
        return supplierName.includes(query) || orderId.includes(query) || productNames.includes(query);
      });
    }

    return result;
  }, [orders, statusFilter, filterWarehouse, filterDateFrom, filterDateTo, searchInput, supplierMap]);

  const handleViewDetail = useCallback((order: Order) => {
    setSelectedOrder(order);
    setShowDetail(true);
  }, []);

  const handleCloseDetail = useCallback(() => {
    setShowDetail(false);
    setSelectedOrder(null);
  }, []);

  const handleReceive = useCallback((order: Order) => {
    setReceiveTarget(order);
  }, []);

  const confirmReceive = useCallback(async () => {
    if (!receiveTarget) return;
    try {
      setActionLoading(receiveTarget.id);
      await purchaseService.receive(receiveTarget.id);
      showToast({ type: "success", message: `Orden #${receiveTarget.id} recibida. Inventario actualizado.` });
      setReceiveTarget(null);
      fetchData();
    } catch (error) {
      const message = getErrorMessage(error, "Error al recibir la orden.");
      showToast({ type: "error", message });
    } finally {
      setActionLoading(null);
    }
  }, [receiveTarget, showToast, fetchData]);

  const handleCancel = useCallback((order: Order) => {
    setCancelTarget(order);
  }, []);

  const confirmCancel = useCallback(async () => {
    if (!cancelTarget) return;
    try {
      setActionLoading(cancelTarget.id);
      await purchaseService.cancel(cancelTarget.id);
      showToast({ type: "success", message: `Orden #${cancelTarget.id} cancelada.` });
      setCancelTarget(null);
      fetchData();
    } catch (error) {
      const message = getErrorMessage(error, "Error al cancelar la orden.");
      showToast({ type: "error", message });
    } finally {
      setActionLoading(null);
    }
  }, [cancelTarget, showToast, fetchData]);

  const handleVoid = useCallback((order: Order) => {
    setVoidTarget(order);
  }, []);

  const confirmVoid = useCallback(async () => {
    if (!voidTarget) return;
    try {
      setActionLoading(voidTarget.id);
      await purchaseService.void(voidTarget.id);
      showToast({ type: "success", message: `Orden #${voidTarget.id} anulada. Inventario revertido.` });
      setVoidTarget(null);
      setShowDetail(false);
      setSelectedOrder(null);
      fetchData();
    } catch (error) {
      const message = getErrorMessage(error, "Error al anular la orden.");
      showToast({ type: "error", message });
    } finally {
      setActionLoading(null);
    }
  }, [voidTarget, showToast, fetchData]);

  const clearFilters = useCallback(() => {
    setStatusFilter("all");
    setFilterWarehouse("");
    setFilterDateFrom("");
    setFilterDateTo("");
    setSearchInput("");
  }, []);

  const columns: Column<Order>[] = useMemo(
    () => [
      {
        key: "id",
        header: "ID",
        sortable: true,
        render: (order) => (
          <span className="font-medium text-gray-800 dark:text-white/90">#{order.id}</span>
        ),
      },
      {
        key: "order_date",
        header: "Fecha",
        sortable: true,
        render: (order) => <span>{formatDate(order.order_date)}</span>,
      },
      {
        key: "supplier_id",
        header: "Proveedor",
        sortable: false,
        render: (order) => (
          <span>{supplierMap.get(order.supplier_id) ?? "Sin proveedor"}</span>
        ),
      },
      {
        key: "warehouse_id",
        header: "Almacén",
        sortable: false,
        render: (order) => (
          <span>{warehouseMap.get(order.warehouse_id) ?? "Desconocido"}</span>
        ),
      },
      {
        key: "productos",
        header: "Productos",
        sortable: false,
        className: "max-w-[220px]",
        render: (order) => {
          if (!order.items || order.items.length === 0) {
            return <span className="text-gray-400 dark:text-gray-500">—</span>;
          }
          return (
            <div className="flex flex-col gap-0.5">
              {order.items.map((item, idx) => (
                <div key={idx} className="flex items-center justify-between gap-2">
                  <span className="text-gray-600 dark:text-gray-400 truncate">
                    {item.product_name}
                  </span>
                  <span className="shrink-0 text-xs tabular-nums text-gray-500 dark:text-gray-400">
                    {item.quantity}
                  </span>
                </div>
              ))}
            </div>
          );
        },
      },
      {
        key: "total_amount",
        header: "Total",
        sortable: true,
        render: (order) => (
          <span className="font-semibold text-gray-800 dark:text-white/90">
            {formatCurrency(order.total_amount)}
          </span>
        ),
      },
      {
        key: "status",
        header: "Estado",
        sortable: true,
        render: (order) => {
          const label = statusLabels[order.status] ?? order.status;
          const color =
            order.status === "received"
              ? "success"
              : order.status === "pending"
                ? "warning"
                : "error";
          return (
            <Badge size="sm" color={color as "success" | "warning" | "error"}>
              {label}
            </Badge>
          );
        },
      },
      {
        key: "actions",
        header: "Acciones",
        sortable: false,
        render: (order) => (
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              startIcon={<EyeIcon />}
              onClick={() => handleViewDetail(order)}
            >
              Ver
            </Button>
            {order.status === "pending" && can("purchases", "update") && (
              <Button
                variant="primary"
                size="sm"
                startIcon={<CheckLineIcon />}
                onClick={() => handleReceive(order)}
                disabled={actionLoading === order.id}
              >
                {actionLoading === order.id ? "..." : "Recibir"}
              </Button>
            )}
            {order.status === "pending" && can("purchases", "update") && (
              <button
                onClick={() => handleCancel(order)}
                disabled={actionLoading === order.id}
                aria-label={`Cancelar orden #${order.id}`}
                className="rounded-lg p-2 text-gray-500 hover:bg-error-50 hover:text-error-500 disabled:opacity-40 dark:text-gray-400 dark:hover:bg-error-500/15 dark:hover:text-error-400"
                title="Cancelar orden"
              >
                <CloseLineIcon className="size-5" />
              </button>
            )}
            {order.status === "received" && can("purchases", "delete") && (
              <button
                onClick={() => handleVoid(order)}
                disabled={actionLoading === order.id}
                aria-label={`Anular orden #${order.id}`}
                className="rounded-lg p-2 text-gray-500 hover:bg-error-50 hover:text-error-500 disabled:opacity-40 dark:text-gray-400 dark:hover:bg-error-500/15 dark:hover:text-error-400"
                title="Anular orden"
              >
                <VoidCartIcon className="size-5" />
              </button>
            )}
          </div>
        ),
      },
    ],
    [supplierMap, warehouseMap, handleViewDetail, handleReceive, handleCancel, handleVoid, can, actionLoading],
  );

  const selectedSupplierName = selectedOrder
    ? supplierMap.get(selectedOrder.supplier_id) ?? "Sin proveedor"
    : "";
  const selectedWarehouseName = selectedOrder
    ? warehouseMap.get(selectedOrder.warehouse_id) ?? "Desconocido"
    : "";
  const selectedCreatedBy = selectedOrder
    ? userMap.get(selectedOrder.created_by) ?? "Desconocido"
    : "";

  const voidSupplierName = voidTarget
    ? supplierMap.get(voidTarget.supplier_id) ?? "Sin proveedor"
    : "";
  const voidWarehouseName = voidTarget
    ? warehouseMap.get(voidTarget.warehouse_id) ?? "Desconocido"
    : "";
  const voidCreatedBy = voidTarget
    ? userMap.get(voidTarget.created_by) ?? "Desconocido"
    : "";

  return (
    <>
      <PageMeta
        title="Historial de Compras | Paraiso Biker"
        description="Historial de compras - Paraiso Biker"
      />
      <PageBreadcrumb pageTitle="Historial de Compras" />

      <div className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-11 rounded-lg border border-gray-300 bg-white px-3 text-sm dark:bg-gray-900 dark:border-gray-700 dark:text-white/90 focus:border-brand-300 focus:outline-none focus:ring-3 focus:ring-brand-500/20"
          >
            <option value="all">Todos los estados</option>
            <option value="pending">Pendientes</option>
            <option value="received">Recibidas</option>
            <option value="cancelled">Canceladas</option>
          </select>

          <select
            value={filterWarehouse}
            onChange={(e) => setFilterWarehouse(e.target.value ? Number(e.target.value) : "")}
            className="h-11 rounded-lg border border-gray-300 bg-white px-3 text-sm dark:bg-gray-900 dark:border-gray-700 dark:text-white/90 focus:border-brand-300 focus:outline-none focus:ring-3 focus:ring-brand-500/20"
          >
            <option value="">Todos los almacenes</option>
            {warehouses.map((w) => (
              <option key={w.id} value={w.id}>{w.name}</option>
            ))}
          </select>

          <DatePicker
            mode="single"
            value={filterDateFrom}
            onChange={(val) => setFilterDateFrom(val || "")}
            placeholder="Desde (YYYY-MM-DD)"
          />
          <DatePicker
            mode="single"
            value={filterDateTo}
            onChange={(val) => setFilterDateTo(val || "")}
            placeholder="Hasta (YYYY-MM-DD)"
          />

          <div className="w-full sm:w-48">
            <SearchInput
              title="Buscar por nombre de proveedor, producto o ID de orden"
              value={searchInput}
              onChange={setSearchInput}
              placeholder="Buscar por proveedor, producto o ID..."
            />
          </div>

          <div className="flex items-center gap-2 sm:ml-auto">
            {hasActiveFilters && (
              <Button
                variant="outline"
                size="sm"
                onClick={clearFilters}
                startIcon={<CloseIcon />}
              >
                Limpiar{activeFilterCount > 0 ? ` (${activeFilterCount})` : ""}
              </Button>
            )}
            <Button
              size="sm"
              variant="primary"
              startIcon={<PlusIcon />}
              onClick={() => navigate("/purchases/new")}
            >
              Nueva Compra
            </Button>
          </div>
        </div>

        <DataTable<Order>
          columns={columns}
          data={filteredOrders}
          loading={loading}
          emptyMessage="No se encontraron compras."
        />
      </div>

      <PurchaseDetailModal
        isOpen={showDetail}
        order={selectedOrder}
        supplierName={selectedSupplierName}
        warehouseName={selectedWarehouseName}
        createdByName={selectedCreatedBy}
        onClose={handleCloseDetail}
        onVoid={() => selectedOrder && handleVoid(selectedOrder)}
        canVoid={can("purchases", "delete")}
        voidLoading={selectedOrder ? actionLoading === selectedOrder.id : false}
      />

      <VoidOrderModal
        isOpen={voidTarget !== null}
        order={voidTarget}
        supplierName={voidSupplierName}
        warehouseName={voidWarehouseName}
        createdByName={voidCreatedBy}
        onClose={() => setVoidTarget(null)}
        onConfirm={confirmVoid}
        loading={voidTarget ? actionLoading === voidTarget.id : false}
      />

      <ConfirmDialog
        isOpen={cancelTarget !== null}
        onClose={() => setCancelTarget(null)}
        onConfirm={confirmCancel}
        title="Cancelar orden"
        message={`¿Cancelar la orden #${cancelTarget?.id}? La orden ya no podrá recibir stock.`}
        confirmText="Cancelar orden"
        cancelText="Volver"
        variant="danger"
        loading={cancelTarget ? actionLoading === cancelTarget.id : false}
      />

      <ConfirmDialog
        isOpen={receiveTarget !== null}
        onClose={() => setReceiveTarget(null)}
        onConfirm={confirmReceive}
        title="Confirmar recepción"
        message={`¿Confirmar recepción de la orden #${receiveTarget?.id}? Esto actualizará el inventario.`}
        confirmText="Confirmar recepción"
        cancelText="Volver"
        variant="warning"
        loading={receiveTarget ? actionLoading === receiveTarget.id : false}
      />
    </>
  );
}