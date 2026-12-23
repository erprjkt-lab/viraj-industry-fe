import { App as AntApp, ConfigProvider } from 'antd'
import { lazy } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { RequireAuth } from '@/components/RequireAuth'
import { CAN_HOVER, DismissibleMessages } from '@/components/ui/DismissibleMessages'
import { AppLayout } from '@/layouts/AppLayout'
import { ALL_NAV_LEAVES } from '@/layouts/navConfig'
import { ComingSoon } from '@/pages/ComingSoon'
import { PendingModule } from '@/pages/PendingModule'
import { Dashboard } from '@/pages/Dashboard'
import { Login } from '@/pages/Login'
import { ANTD_THEME } from '@/theme/antd-theme'

// Each module's pages load on first visit to that module rather than in one
// up-front bundle; a module's chunk is fetched once and shared by its pages.
// (Dashboard and Login stay eager: they are where every session starts.)
const loadAdmin = () => import('@/modules/admin')
const CompanyInfo = lazy(() => loadAdmin().then(m => ({ default: m.CompanyInfo })))
const loadHr = () => import('@/modules/hr')
const DepartmentList = lazy(() => loadHr().then(m => ({ default: m.DepartmentList })))
const DesignationList = lazy(() => loadHr().then(m => ({ default: m.DesignationList })))
const EmployeeDetail = lazy(() => loadHr().then(m => ({ default: m.EmployeeDetail })))
const EmployeeForm = lazy(() => loadHr().then(m => ({ default: m.EmployeeForm })))
const EmployeeList = lazy(() => loadHr().then(m => ({ default: m.EmployeeList })))
const AttendanceList = lazy(() => loadHr().then(m => ({ default: m.AttendanceList })))
const ShiftList = lazy(() => loadHr().then(m => ({ default: m.ShiftList })))
const UserPermissionList = lazy(() => loadHr().then(m => ({ default: m.UserPermissionList })))
const loadInventory = () => import('@/modules/inventory')
const LocationList = lazy(() => loadInventory().then(m => ({ default: m.LocationList })))
const OpeningStockList = lazy(() => loadInventory().then(m => ({ default: m.OpeningStockList })))
const StockAdjustmentDetail = lazy(() =>
  loadInventory().then(m => ({ default: m.StockAdjustmentDetail })),
)
const StockAdjustmentForm = lazy(() =>
  loadInventory().then(m => ({ default: m.StockAdjustmentForm })),
)
const StockAdjustmentList = lazy(() =>
  loadInventory().then(m => ({ default: m.StockAdjustmentList })),
)
const StockBalance = lazy(() => loadInventory().then(m => ({ default: m.StockBalance })))
const StockIssueList = lazy(() => loadInventory().then(m => ({ default: m.StockIssueList })))
const StockLedger = lazy(() => loadInventory().then(m => ({ default: m.StockLedger })))
const StockRequisitionDetail = lazy(() =>
  loadInventory().then(m => ({ default: m.StockRequisitionDetail })),
)
const StockRequisitionForm = lazy(() =>
  loadInventory().then(m => ({ default: m.StockRequisitionForm })),
)
const StockRequisitionList = lazy(() =>
  loadInventory().then(m => ({ default: m.StockRequisitionList })),
)
const StockTransferList = lazy(() => loadInventory().then(m => ({ default: m.StockTransferList })))
const loadMasters = () => import('@/modules/masters')
const ConsumableList = lazy(() => loadMasters().then(m => ({ default: m.ConsumableList })))
const CustomerDetail = lazy(() => loadMasters().then(m => ({ default: m.CustomerDetail })))
const CustomerForm = lazy(() => loadMasters().then(m => ({ default: m.CustomerForm })))
const CustomerList = lazy(() => loadMasters().then(m => ({ default: m.CustomerList })))
const DieBlockList = lazy(() => loadMasters().then(m => ({ default: m.DieBlockList })))
const FinishedGoodForm = lazy(() => loadMasters().then(m => ({ default: m.FinishedGoodForm })))
const FinishedGoodList = lazy(() => loadMasters().then(m => ({ default: m.FinishedGoodList })))
const FixtureList = lazy(() => loadMasters().then(m => ({ default: m.FixtureList })))
const GaugeInstrumentList = lazy(() =>
  loadMasters().then(m => ({ default: m.GaugeInstrumentList })),
)
const HsnCodeList = lazy(() => loadMasters().then(m => ({ default: m.HsnCodeList })))
const ItemCategoryList = lazy(() => loadMasters().then(m => ({ default: m.ItemCategoryList })))
const ItemsLayout = lazy(() => loadMasters().then(m => ({ default: m.ItemsLayout })))
const MachineList = lazy(() => loadMasters().then(m => ({ default: m.MachineList })))
const MaterialGradeList = lazy(() => loadMasters().then(m => ({ default: m.MaterialGradeList })))
const PackingMaterialList = lazy(() =>
  loadMasters().then(m => ({ default: m.PackingMaterialList })),
)
const RawMaterialForm = lazy(() => loadMasters().then(m => ({ default: m.RawMaterialForm })))
const RawMaterialList = lazy(() => loadMasters().then(m => ({ default: m.RawMaterialList })))
const SupplierDetail = lazy(() => loadMasters().then(m => ({ default: m.SupplierDetail })))
const SupplierForm = lazy(() => loadMasters().then(m => ({ default: m.SupplierForm })))
const SupplierList = lazy(() => loadMasters().then(m => ({ default: m.SupplierList })))
const UomList = lazy(() => loadMasters().then(m => ({ default: m.UomList })))
const VendorDetail = lazy(() => loadMasters().then(m => ({ default: m.VendorDetail })))
const VendorForm = lazy(() => loadMasters().then(m => ({ default: m.VendorForm })))
const VendorList = lazy(() => loadMasters().then(m => ({ default: m.VendorList })))
const loadProcurement = () => import('@/modules/procurement')
const PurchaseEnquiryCompare = lazy(() =>
  loadProcurement().then(m => ({ default: m.PurchaseEnquiryCompare })),
)
const PurchaseEnquiryDetail = lazy(() =>
  loadProcurement().then(m => ({ default: m.PurchaseEnquiryDetail })),
)
const PurchaseEnquiryForm = lazy(() =>
  loadProcurement().then(m => ({ default: m.PurchaseEnquiryForm })),
)
const PurchaseEnquiryList = lazy(() =>
  loadProcurement().then(m => ({ default: m.PurchaseEnquiryList })),
)
const PurchaseGrnDetail = lazy(() =>
  loadProcurement().then(m => ({ default: m.PurchaseGrnDetail })),
)
const PurchaseGrnForm = lazy(() => loadProcurement().then(m => ({ default: m.PurchaseGrnForm })))
const PurchaseGrnList = lazy(() => loadProcurement().then(m => ({ default: m.PurchaseGrnList })))
const PurchaseInvoiceList = lazy(() =>
  loadProcurement().then(m => ({ default: m.PurchaseInvoiceList })),
)
const PurchaseInvoiceDetail = lazy(() =>
  loadProcurement().then(m => ({ default: m.PurchaseInvoiceDetail })),
)
const PurchaseOrderDetail = lazy(() =>
  loadProcurement().then(m => ({ default: m.PurchaseOrderDetail })),
)
const PurchaseOrderForm = lazy(() =>
  loadProcurement().then(m => ({ default: m.PurchaseOrderForm })),
)
const PurchaseOrderList = lazy(() =>
  loadProcurement().then(m => ({ default: m.PurchaseOrderList })),
)
const PurchaseRequisitionDetail = lazy(() =>
  loadProcurement().then(m => ({ default: m.PurchaseRequisitionDetail })),
)
const PurchaseRequisitionForm = lazy(() =>
  loadProcurement().then(m => ({ default: m.PurchaseRequisitionForm })),
)
const PurchaseRequisitionList = lazy(() =>
  loadProcurement().then(m => ({ default: m.PurchaseRequisitionList })),
)
const SupplierQuotationForm = lazy(() =>
  loadProcurement().then(m => ({ default: m.SupplierQuotationForm })),
)
const loadMaintenance = () => import('@/modules/maintenance')
const MaintenanceLogList = lazy(() =>
  loadMaintenance().then(m => ({ default: m.MaintenanceLogList })),
)
const MaintenanceScheduleList = lazy(() =>
  loadMaintenance().then(m => ({ default: m.MaintenanceScheduleList })),
)
const loadProduction = () => import('@/modules/production')
const BomList = lazy(() => loadProduction().then(m => ({ default: m.BomList })))
const ItemBomForm = lazy(() => loadProduction().then(m => ({ default: m.ItemBomForm })))
const InspectionParameterList = lazy(() =>
  loadProduction().then(m => ({ default: m.InspectionParameterList })),
)
const ItemInspectionParameterForm = lazy(() =>
  loadProduction().then(m => ({ default: m.ItemInspectionParameterForm })),
)
const ItemProcessRouteForm = lazy(() =>
  loadProduction().then(m => ({ default: m.ItemProcessRouteForm })),
)
const LabourCostList = lazy(() => loadProduction().then(m => ({ default: m.LabourCostList })))
const ItemCostingList = lazy(() => loadProduction().then(m => ({ default: m.ItemCostingList })))
const FurnaceLogList = lazy(() => loadProduction().then(m => ({ default: m.FurnaceLogList })))
const SalesOrderStatusList = lazy(() =>
  loadProduction().then(m => ({ default: m.SalesOrderStatusList })),
)
const JobCardDetail = lazy(() => loadProduction().then(m => ({ default: m.JobCardDetail })))
const JobCardForm = lazy(() => loadProduction().then(m => ({ default: m.JobCardForm })))
const JobCardList = lazy(() => loadProduction().then(m => ({ default: m.JobCardList })))
const OutsourceList = lazy(() => loadProduction().then(m => ({ default: m.OutsourceList })))
const ProcessList = lazy(() => loadProduction().then(m => ({ default: m.ProcessList })))
const ProductionEntryList = lazy(() =>
  loadProduction().then(m => ({ default: m.ProductionEntryList })),
)
const RejectionReasonList = lazy(() =>
  loadProduction().then(m => ({ default: m.RejectionReasonList })),
)
const RejectionReviewDetail = lazy(() =>
  loadProduction().then(m => ({ default: m.RejectionReviewDetail })),
)
const RejectionReviewList = lazy(() =>
  loadProduction().then(m => ({ default: m.RejectionReviewList })),
)
const loadQuality = () => import('@/modules/quality')
const CustomerComplaintDetail = lazy(() =>
  loadQuality().then(m => ({ default: m.CustomerComplaintDetail })),
)
const CustomerComplaintList = lazy(() =>
  loadQuality().then(m => ({ default: m.CustomerComplaintList })),
)
const FirList = lazy(() => loadQuality().then(m => ({ default: m.FirList })))
const IirList = lazy(() => loadQuality().then(m => ({ default: m.IirList })))
const IprList = lazy(() => loadQuality().then(m => ({ default: m.IprList })))
const loadReports = () => import('@/modules/reports')
const ReportPage = lazy(() => loadReports().then(m => ({ default: m.ReportPage })))
const ReportsLanding = lazy(() => loadReports().then(m => ({ default: m.ReportsLanding })))
const loadSales = () => import('@/modules/sales')
const CustomerPriceList = lazy(() => loadSales().then(m => ({ default: m.CustomerPriceList })))
const DeliveryChallanDetail = lazy(() =>
  loadSales().then(m => ({ default: m.DeliveryChallanDetail })),
)
const DeliveryChallanForm = lazy(() => loadSales().then(m => ({ default: m.DeliveryChallanForm })))
const DeliveryChallanList = lazy(() => loadSales().then(m => ({ default: m.DeliveryChallanList })))
const SalesEnquiryDetail = lazy(() => loadSales().then(m => ({ default: m.SalesEnquiryDetail })))
const SalesEnquiryForm = lazy(() => loadSales().then(m => ({ default: m.SalesEnquiryForm })))
const SalesEnquiryList = lazy(() => loadSales().then(m => ({ default: m.SalesEnquiryList })))
const SalesInvoiceDetail = lazy(() => loadSales().then(m => ({ default: m.SalesInvoiceDetail })))
const SalesInvoiceList = lazy(() => loadSales().then(m => ({ default: m.SalesInvoiceList })))
const SalesOrderDetail = lazy(() => loadSales().then(m => ({ default: m.SalesOrderDetail })))
const SalesOrderForm = lazy(() => loadSales().then(m => ({ default: m.SalesOrderForm })))
const SalesOrderList = lazy(() => loadSales().then(m => ({ default: m.SalesOrderList })))
const SalesQuotationDetail = lazy(() =>
  loadSales().then(m => ({ default: m.SalesQuotationDetail })),
)
const SalesQuotationForm = lazy(() => loadSales().then(m => ({ default: m.SalesQuotationForm })))
const SalesQuotationList = lazy(() => loadSales().then(m => ({ default: m.SalesQuotationList })))

// Sidebar leaves that already have a real page — everything else in
// navConfig falls back to a ComingSoon placeholder route below.
const IMPLEMENTED_PATHS = new Set([
  '/hr/employees',
  '/hr/departments',
  '/hr/designations',
  '/hr/shifts',
  '/hr/user-permissions',
  '/hr/attendance',
  '/masters/customers',
  '/masters/units',
  '/masters/suppliers',
  '/masters/vendors',
  '/masters/finished-goods',
  '/masters/raw-materials',
  '/masters/items',
  '/hsn-category-grade/hsn-codes',
  '/hsn-category-grade/item-categories',
  '/hsn-category-grade/material-grades',
  '/purchase/requisitions',
  '/purchase/enquiries',
  '/purchase/orders',
  '/purchase/grn',
  '/purchase/invoices',
  '/sales/enquiries',
  '/sales/quotations',
  '/sales/orders',
  '/sales/delivery-challans',
  '/sales/invoices',
  '/sales/customer-prices',
  '/inventory/ledger',
  '/inventory/stock-balance',
  '/inventory/requisitions',
  '/inventory/adjustments',
  '/inventory/stock-issues',
  '/inventory/transfers',
  '/inventory/opening-stock',
  '/inventory/issue-material',
  '/inventory/locations',
  '/production/process',
  '/production/bom',
  '/production/work-orders',
  '/production/outsource',
  '/production/rejection-review',
  '/production/entries',
  '/production/furnace-logs',
  '/production/sales-order-status',
  '/production/labour-cost-per-kg',
  '/production/item-costing',
  '/maintenance/schedules',
  '/maintenance/logs',
  '/quality/ipr',
  '/quality/fir',
  '/quality/iir',
  '/quality/customer-complaints',
  '/quality/inspection-parameters',
  '/admin/company-info',
])

function App() {
  return (
    <ConfigProvider theme={ANTD_THEME}>
      {/* duration: longer than antd's 3s default — API validation errors can be
          a full sentence and were dismissing before they could be read.

          pauseOnHover: antd defaults this to true, which on a touch screen is a
          trap — tapping a toast latches :hover, so the countdown pauses and the
          toast sits there until something else is tapped. That read as "it stays
          for 15 seconds and won't close", because trying to dismiss it was what
          kept it alive. Keep the pause only where a real pointer can hover.

          maxCount: caps the stack so a burst of row-level errors can't bury the
          screen — and keeps "tap to dismiss" to a predictable handful. */}
      <AntApp message={{ duration: 5, pauseOnHover: CAN_HOVER, maxCount: 3 }}>
        <DismissibleMessages />
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route element={<RequireAuth />}>
              <Route element={<AppLayout />}>
                <Route index element={<Dashboard />} />
                <Route path="/hr/employees" element={<EmployeeList />} />
                <Route path="/hr/employees/new" element={<EmployeeForm />} />
                <Route path="/hr/employees/:id" element={<EmployeeDetail />} />
                <Route path="/hr/employees/:id/edit" element={<EmployeeForm />} />
                <Route path="/hr/departments" element={<DepartmentList />} />
                <Route path="/hr/designations" element={<DesignationList />} />
                <Route path="/hr/shifts" element={<ShiftList />} />
                <Route path="/hr/user-permissions" element={<UserPermissionList />} />
                <Route path="/hr/attendance" element={<AttendanceList />} />

                <Route path="/masters/customers" element={<CustomerList />} />
                <Route path="/masters/customers/new" element={<CustomerForm />} />
                <Route path="/masters/customers/:id" element={<CustomerDetail />} />
                <Route path="/masters/customers/:id/edit" element={<CustomerForm />} />

                <Route path="/masters/suppliers" element={<SupplierList />} />
                <Route path="/masters/suppliers/new" element={<SupplierForm />} />
                <Route path="/masters/suppliers/:id" element={<SupplierDetail />} />
                <Route path="/masters/suppliers/:id/edit" element={<SupplierForm />} />

                <Route path="/masters/vendors" element={<VendorList />} />
                <Route path="/masters/vendors/new" element={<VendorForm />} />
                <Route path="/masters/vendors/:id" element={<VendorDetail />} />
                <Route path="/masters/vendors/:id/edit" element={<VendorForm />} />

                <Route path="/masters/finished-goods" element={<FinishedGoodList />} />
                <Route path="/masters/finished-goods/new" element={<FinishedGoodForm />} />
                <Route path="/masters/finished-goods/:id/edit" element={<FinishedGoodForm />} />

                <Route path="/masters/raw-materials" element={<RawMaterialList />} />
                <Route path="/masters/raw-materials/new" element={<RawMaterialForm />} />
                <Route path="/masters/raw-materials/:id/edit" element={<RawMaterialForm />} />
                <Route
                  path="/masters/raw-materials/:itemId/inspection-parameters"
                  element={<ItemInspectionParameterForm />}
                />

                <Route path="/masters/items" element={<ItemsLayout />}>
                  <Route index element={<Navigate to="consumables" replace />} />
                  <Route path="consumables" element={<ConsumableList />} />
                  <Route path="machine" element={<MachineList />} />
                  <Route path="gauges-instruments" element={<GaugeInstrumentList />} />
                  <Route path="packing-materials" element={<PackingMaterialList />} />
                  <Route path="fixtures" element={<FixtureList />} />
                  <Route path="dies-blocks" element={<DieBlockList />} />
                </Route>

                <Route path="/masters/units" element={<UomList />} />

                <Route path="/hsn-category-grade/hsn-codes" element={<HsnCodeList />} />
                <Route path="/hsn-category-grade/item-categories" element={<ItemCategoryList />} />
                <Route path="/hsn-category-grade/material-grades" element={<MaterialGradeList />} />

                <Route path="/purchase/requisitions" element={<PurchaseRequisitionList />} />
                <Route path="/purchase/requisitions/new" element={<PurchaseRequisitionForm />} />
                <Route path="/purchase/requisitions/:id" element={<PurchaseRequisitionDetail />} />
                <Route
                  path="/purchase/requisitions/:id/edit"
                  element={<PurchaseRequisitionForm />}
                />

                <Route path="/purchase/enquiries" element={<PurchaseEnquiryList />} />
                <Route path="/purchase/enquiries/new" element={<PurchaseEnquiryForm />} />
                <Route path="/purchase/enquiries/:id" element={<PurchaseEnquiryDetail />} />
                <Route
                  path="/purchase/enquiries/:id/compare"
                  element={<PurchaseEnquiryCompare />}
                />
                <Route
                  path="/purchase/enquiries/:id/quotations/:peSupplierId"
                  element={<SupplierQuotationForm />}
                />

                <Route path="/purchase/orders" element={<PurchaseOrderList />} />
                <Route path="/purchase/orders/new" element={<PurchaseOrderForm />} />
                <Route path="/purchase/orders/:id" element={<PurchaseOrderDetail />} />

                <Route path="/purchase/grn" element={<PurchaseGrnList />} />
                <Route path="/purchase/grn/new" element={<PurchaseGrnForm />} />
                <Route path="/purchase/grn/:id" element={<PurchaseGrnDetail />} />
                <Route path="/purchase/invoices" element={<PurchaseInvoiceList />} />
                <Route path="/purchase/invoices/:id" element={<PurchaseInvoiceDetail />} />

                <Route path="/sales/enquiries" element={<SalesEnquiryList />} />
                <Route path="/sales/enquiries/new" element={<SalesEnquiryForm />} />
                <Route path="/sales/enquiries/:id" element={<SalesEnquiryDetail />} />
                <Route path="/sales/enquiries/:id/edit" element={<SalesEnquiryForm />} />

                <Route path="/sales/quotations" element={<SalesQuotationList />} />
                <Route path="/sales/quotations/new" element={<SalesQuotationForm />} />
                <Route path="/sales/quotations/:id" element={<SalesQuotationDetail />} />
                <Route path="/sales/quotations/:id/edit" element={<SalesQuotationForm />} />

                <Route path="/sales/orders" element={<SalesOrderList />} />
                <Route path="/sales/orders/new" element={<SalesOrderForm />} />
                <Route path="/sales/orders/:id" element={<SalesOrderDetail />} />
                <Route path="/sales/orders/:id/edit" element={<SalesOrderForm />} />

                <Route path="/sales/delivery-challans" element={<DeliveryChallanList />} />
                <Route path="/sales/delivery-challans/new" element={<DeliveryChallanForm />} />
                <Route path="/sales/delivery-challans/:id" element={<DeliveryChallanDetail />} />

                <Route path="/sales/invoices" element={<SalesInvoiceList />} />
                <Route path="/sales/invoices/:id" element={<SalesInvoiceDetail />} />

                <Route path="/sales/customer-prices" element={<CustomerPriceList />} />

                <Route path="/inventory/ledger" element={<StockLedger />} />
                <Route path="/inventory/stock-balance" element={<StockBalance />} />

                <Route path="/inventory/requisitions" element={<StockRequisitionList />} />
                <Route path="/inventory/requisitions/new" element={<StockRequisitionForm />} />
                <Route path="/inventory/requisitions/:id" element={<StockRequisitionDetail />} />
                <Route path="/inventory/requisitions/:id/edit" element={<StockRequisitionForm />} />

                <Route path="/inventory/adjustments" element={<StockAdjustmentList />} />
                <Route path="/inventory/adjustments/new" element={<StockAdjustmentForm />} />
                <Route path="/inventory/adjustments/:id" element={<StockAdjustmentDetail />} />

                <Route path="/inventory/locations" element={<LocationList />} />
                <Route path="/inventory/stock-issues" element={<StockIssueList />} />
                <Route path="/inventory/transfers" element={<StockTransferList />} />
                <Route path="/inventory/opening-stock" element={<OpeningStockList />} />
                <Route
                  path="/inventory/issue-material"
                  element={<Navigate to="/inventory/stock-issues" replace />}
                />

                <Route path="/production/process" element={<ProcessList />} />
                <Route path="/production/bom" element={<BomList />} />
                <Route
                  path="/production/bom/:itemId/process-route"
                  element={<ItemProcessRouteForm />}
                />
                <Route path="/production/bom/:itemId/item-bom" element={<ItemBomForm />} />
                <Route
                  path="/production/bom/:itemId/inspection-parameters"
                  element={<ItemInspectionParameterForm />}
                />
                <Route path="/production/work-orders" element={<JobCardList />} />
                <Route path="/production/work-orders/new" element={<JobCardForm />} />
                <Route path="/production/work-orders/:id" element={<JobCardDetail />} />
                <Route path="/production/outsource" element={<OutsourceList />} />

                <Route path="/production/rejection-review" element={<RejectionReviewList />} />
                <Route path="/production/entries" element={<ProductionEntryList />} />
                <Route
                  path="/production/entries/job-cards/:jobCardId"
                  element={<RejectionReviewDetail />}
                />
                <Route path="/production/rejection-reasons" element={<RejectionReasonList />} />
                <Route path="/production/furnace-logs" element={<FurnaceLogList />} />
                <Route path="/production/sales-order-status" element={<SalesOrderStatusList />} />
                <Route path="/production/labour-cost-per-kg" element={<LabourCostList />} />
                <Route path="/production/item-costing" element={<ItemCostingList />} />

                <Route path="/maintenance/schedules" element={<MaintenanceScheduleList />} />
                <Route path="/maintenance/logs" element={<MaintenanceLogList />} />

                <Route path="/quality/ipr" element={<IprList />} />
                <Route path="/quality/fir" element={<FirList />} />
                <Route path="/quality/iir" element={<IirList />} />
                <Route
                  path="/quality/inspection-parameters"
                  element={<InspectionParameterList />}
                />
                <Route path="/quality/customer-complaints" element={<CustomerComplaintList />} />
                <Route
                  path="/quality/customer-complaints/:id"
                  element={<CustomerComplaintDetail />}
                />

                <Route path="/admin/company-info" element={<CompanyInfo />} />

                {/* One generic page serves every report; the slug picks its config. */}
                <Route path="/reports" element={<ReportsLanding />} />
                <Route path="/reports/:slug" element={<ReportPage />} />

                {ALL_NAV_LEAVES.filter(leaf => !IMPLEMENTED_PATHS.has(leaf.path)).map(leaf => (
                  <Route
                    key={leaf.path}
                    path={leaf.path}
                    element={<ComingSoon title={leaf.label} />}
                  />
                ))}
                {/* BE menu modules this app has no screen for yet (see sidebarNav). */}
                <Route path="/pending/:moduleKey" element={<PendingModule />} />

                <Route path="*" element={<Navigate to="/" replace />} />
              </Route>
            </Route>
          </Routes>
        </BrowserRouter>
      </AntApp>
    </ConfigProvider>
  )
}

export default App
