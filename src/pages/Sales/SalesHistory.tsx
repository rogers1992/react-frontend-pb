import { useState, useEffect, useCallback, useMemo } from "react";
import { useNavigate } from "react-router";
import PageMeta from "../../components/common/PageMeta";
import PageBreadcrumb from "../../components/common/PageBreadCrumb";
import DataTable from "../../components/common/DataTable";
import SearchInput from "../../components/common/SearchInput";
import DatePicker from "../../components/form/date-picker";
import Button from "../../components/ui/button/Button";
import { PlusIcon, CloseIcon } from "../../icons";
import { useToast } from "../../context/ToastContext";
import { usePermissions } from "../../hooks/usePermissions";
import { salesService } from "../../services/sales.service";
import { customerService } from "../../services/customer.service";
import { userService } from "../../services/user.service";
import { warehouseService } from "../../services/warehouse.service";
import { getErrorMessage } from "../../utils/error";
import { toLocalDateString } from "../../utils/date";
import type { Sale, Customer, User, Warehouse } from "../../types";
import { getSaleColumns } from "./components/SaleTable";
import SaleDetailModal from "./components/SaleDetailModal";
import VoidSaleModal from "./components/VoidSaleModal";

export default function SalesHistory() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const { can } = usePermissions();

  const [sales, setSales] = useState<Sale[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterWarehouse, setFilterWarehouse] = useState<number | "">("");
  const [filterDateFrom, setFilterDateFrom] = useState("");
  const [filterDateTo, setFilterDateTo] = useState("");

  const [selectedSale, setSelectedSale] = useState<Sale | null>(null);
  const [showDetail, setShowDetail] = useState(false);
  const [actionLoading, setActionLoading] = useState<number | null>(null);
  const [voidTarget, setVoidTarget] = useState<Sale | null>(null);

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      const [salesData, customersData, usersData, warehousesData] = await Promise.all([
        salesService.getAll(0, 200),
        customerService.getAll(0, 1000),
        userService.getAll(0, 200),
        warehouseService.getAll(0, 100),
      ]);
      setSales(salesData);
      setCustomers(customersData.items);
      setUsers(usersData);
      setWarehouses(warehousesData);
    } catch (error) {
      const message = getErrorMessage(error, "Error al cargar las ventas.");
      showToast({ type: "error", message });
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const customerMap = useMemo(() => {
    const map = new Map<number, string>();
    customers.forEach((c) => {
      map.set(c.id, `${c.first_name} ${c.last_name}`);
    });
    return map;
  }, [customers]);

  const userMap = useMemo(() => {
    const map = new Map<number, string>();
    users.forEach((u) => {
      map.set(u.id, `${u.first_name} ${u.last_name}`);
    });
    return map;
  }, [users]);

  const hasActiveFilters = filterWarehouse !== "" || filterDateFrom !== "" || filterDateTo !== "";

  const activeFilterCount = [
    filterWarehouse !== "",
    filterDateFrom !== "",
    filterDateTo !== "",
    searchQuery.trim() !== "",
  ].filter(Boolean).length;

  const filteredSales = useMemo(() => {
    let result = sales;

    if (filterWarehouse !== "") {
      result = result.filter((sale) => sale.warehouse_id === filterWarehouse);
    }

    if (filterDateFrom !== "") {
      result = result.filter((sale) => {
        const saleDate = toLocalDateString(sale.sale_date);
        return saleDate >= filterDateFrom;
      });
    }

    if (filterDateTo !== "") {
      result = result.filter((sale) => {
        const saleDate = toLocalDateString(sale.sale_date);
        return saleDate <= filterDateTo;
      });
    }

    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      result = result.filter((sale) => {
        const customerName = customerMap.get(sale.customer_id)?.toLowerCase() ?? "";
        const saleId = String(sale.id);
        const notes = (sale.notes || "").toLowerCase();
        const productNames = sale.items.map((i) => i.product_name.toLowerCase()).join(" ");
        return customerName.includes(query) || saleId.includes(query) || notes.includes(query) || productNames.includes(query);
      });
    }

    return result;
  }, [sales, filterWarehouse, filterDateFrom, filterDateTo, searchQuery, customerMap]);

  const handleViewDetail = useCallback((sale: Sale) => {
    setSelectedSale(sale);
    setShowDetail(true);
  }, []);

  const handleCloseDetail = useCallback(() => {
    setShowDetail(false);
    setSelectedSale(null);
  }, []);

  const handleVoid = useCallback((sale: Sale) => {
    setVoidTarget(sale);
  }, []);

  const handleCloseVoid = useCallback(() => {
    setVoidTarget(null);
  }, []);

  const confirmVoid = useCallback(async () => {
    if (!voidTarget) return;
    try {
      setActionLoading(voidTarget.id);
      await salesService.cancel(voidTarget.id);
      showToast({ type: "success", message: `Venta #${voidTarget.id} anulada. Inventario restaurado.` });
      setVoidTarget(null);
      setShowDetail(false);
      setSelectedSale(null);
      fetchData();
    } catch (error) {
      const message = getErrorMessage(error, "Error al anular la venta.");
      showToast({ type: "error", message });
    } finally {
      setActionLoading(null);
    }
  }, [voidTarget, showToast, fetchData]);

  const clearFilters = useCallback(() => {
    setFilterWarehouse("");
    setFilterDateFrom("");
    setFilterDateTo("");
  }, []);

  const columns = getSaleColumns(customerMap, userMap, handleViewDetail, handleVoid, can("sales", "delete"), actionLoading);

  const customerName = selectedSale
    ? customerMap.get(selectedSale.customer_id) ?? "Cliente General"
    : "";

  const sellerName = selectedSale
    ? userMap.get(selectedSale.user_id) ?? "Desconocido"
    : "";

  const voidCustomerName = voidTarget
    ? customerMap.get(voidTarget.customer_id) ?? "Cliente General"
    : "";

  const voidSellerName = voidTarget
    ? userMap.get(voidTarget.user_id) ?? "Desconocido"
    : "";

  return (
    <>
      <PageMeta title="Historial de Ventas | Paraiso Biker" description="Historial de ventas - Paraiso Biker" />
      <PageBreadcrumb pageTitle="Historial de Ventas" />

      <div className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end">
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
              title="Buscar por nombre de cliente, producto o ID de venta"
              value={searchQuery}
              onChange={setSearchQuery}
              placeholder="Buscar por cliente, producto o ID..."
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
              onClick={() => navigate("/sales/new")}
            >
              Nueva Venta
            </Button>
          </div>
        </div>

        <DataTable<Sale>
          columns={columns}
          data={filteredSales}
          loading={loading}
          emptyMessage="No se encontraron ventas."
        />
      </div>

      <SaleDetailModal
        isOpen={showDetail}
        sale={selectedSale}
        customerName={customerName}
        sellerName={sellerName}
        onClose={handleCloseDetail}
        onVoid={() => selectedSale && handleVoid(selectedSale)}
        canVoid={can("sales", "delete")}
        voidLoading={selectedSale ? actionLoading === selectedSale.id : false}
      />

      <VoidSaleModal
        isOpen={voidTarget !== null}
        sale={voidTarget}
        customerName={voidCustomerName}
        sellerName={voidSellerName}
        onClose={handleCloseVoid}
        onConfirm={confirmVoid}
        loading={voidTarget ? actionLoading === voidTarget.id : false}
      />
    </>
  );
}
