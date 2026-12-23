import {
  AppstoreOutlined,
  BarChartOutlined,
  BuildOutlined,
  DashboardOutlined,
  InboxOutlined,
  SafetyCertificateOutlined,
  ShopOutlined,
  ShoppingCartOutlined,
  TagsOutlined,
  TeamOutlined,
  ToolOutlined,
} from '@ant-design/icons'
import type { ReactNode } from 'react'

export interface NavLeaf {
  path: string
  label: string
}

export interface NavGroup {
  key: string
  icon: ReactNode
  label: string
  children: NavLeaf[]
}

export const DASHBOARD_ITEM = { key: '/', icon: <DashboardOutlined />, label: 'Dashboard' }

export const NAV_GROUPS: NavGroup[] = [
  {
    key: '/hr',
    icon: <TeamOutlined />,
    label: 'HR / User',
    children: [
      { path: '/hr/employees', label: 'Employee' },
      { path: '/hr/shifts', label: 'Shift' },
      { path: '/hr/departments', label: 'Department' },
      { path: '/hr/designations', label: 'Designation' },
      { path: '/hr/user-permissions', label: 'User Permission' },
      { path: '/hr/attendance', label: 'Attendance' },
      { path: '/hr/leave', label: 'Leave' },
      { path: '/hr/payroll', label: 'Payroll' },
      { path: '/hr/holidays', label: 'Holiday' },
    ],
  },
  {
    key: '/masters',
    icon: <AppstoreOutlined />,
    label: 'Masters',
    children: [
      { path: '/masters/customers', label: 'Customer' },
      { path: '/masters/vendors', label: 'Vendor' },
      { path: '/masters/suppliers', label: 'Supplier' },
      { path: '/masters/finished-goods', label: 'Finished Good' },
      { path: '/masters/raw-materials', label: 'Raw Material' },
      { path: '/masters/items', label: 'Items' },
      { path: '/masters/categories', label: 'Category' },
      { path: '/masters/units', label: 'Unit' },
      { path: '/masters/terms', label: 'Terms & Conditions' },
    ],
  },
  {
    key: '/hsn-category-grade',
    icon: <TagsOutlined />,
    label: 'Hsn & Category & Grade',
    children: [
      { path: '/hsn-category-grade/hsn-codes', label: 'HSN Master' },
      { path: '/hsn-category-grade/item-categories', label: 'Item Category' },
      { path: '/hsn-category-grade/material-grades', label: 'Material Grade' },
    ],
  },
  {
    key: '/purchase',
    icon: <ShoppingCartOutlined />,
    label: 'Purchase',
    children: [
      { path: '/purchase/requisitions', label: 'Purchase Requisition' },
      { path: '/purchase/enquiries', label: 'Purchase Enquiry' },
      { path: '/purchase/orders', label: 'Purchase Order' },
      { path: '/purchase/grn', label: 'GRN' },
      { path: '/purchase/invoices', label: 'Purchase Invoice' },
    ],
  },
  {
    key: '/sales',
    icon: <ShopOutlined />,
    label: 'Sales',
    children: [
      { path: '/sales/enquiries', label: 'Sales Enquiry' },
      { path: '/sales/quotations', label: 'Quotation' },
      { path: '/sales/orders', label: 'Sales Order' },
      { path: '/sales/delivery-challans', label: 'Delivery Challan' },
      { path: '/sales/invoices', label: 'Sales Invoice' },
      { path: '/sales/customer-prices', label: 'Customer Price List' },
    ],
  },
  {
    key: '/inventory',
    icon: <InboxOutlined />,
    label: 'Inventory',
    children: [
      { path: '/inventory/locations', label: 'Store Location' },
      { path: '/inventory/transfers', label: 'Stock Transfer' },
      { path: '/inventory/opening-stock', label: 'Opening Stock' },
      { path: '/inventory/requisitions', label: 'Stock Requisition' },
      { path: '/inventory/adjustments', label: 'Stock Adjustment' },
      { path: '/inventory/ledger', label: 'Stock Ledger' },
      { path: '/inventory/stock-balance', label: 'Stock Balance' },
      { path: '/inventory/stock-issues', label: 'Stock Issue' },
    ],
  },
  {
    key: '/production',
    icon: <ToolOutlined />,
    label: 'Production',
    children: [
      { path: '/production/process', label: 'Process' },
      { path: '/production/bom', label: 'BOM' },
      { path: '/production/work-orders', label: 'Work Order (Jobcard)' },
      { path: '/production/sales-order-status', label: 'Sales Order Status' },
      { path: '/production/outsource', label: 'Outsource' },
      { path: '/production/rejection-review', label: 'Rejection Review' },
      { path: '/production/entries', label: 'Production Entry' },
      { path: '/production/furnace-logs', label: 'Furnace Log Sheet' },
      { path: '/production/labour-cost-per-kg', label: 'Labour Cost Per Kg' },
      { path: '/production/item-costing', label: 'Item Costing' },
    ],
  },
  {
    key: '/maintenance',
    icon: <BuildOutlined />,
    label: 'Maintenance',
    children: [
      { path: '/maintenance/schedules', label: 'Schedules' },
      { path: '/maintenance/logs', label: 'Logs' },
    ],
  },
  {
    key: '/quality',
    icon: <SafetyCertificateOutlined />,
    label: 'Quality',
    children: [
      { path: '/quality/ipr', label: 'IPR' },
      { path: '/quality/fir', label: 'FIR' },
      { path: '/quality/iir', label: 'IIR' },
    ],
  },
  {
    key: '/reports',
    icon: <BarChartOutlined />,
    label: 'Reports',
    children: [
      { path: '/reports/sales', label: 'Sales' },
      { path: '/reports/purchase', label: 'Purchase' },
      { path: '/reports/inventory', label: 'Inventory' },
      { path: '/reports/hr', label: 'HR' },
      { path: '/reports/production', label: 'Production' },
    ],
  },
]

export const ALL_NAV_LEAVES: NavLeaf[] = NAV_GROUPS.flatMap(group => group.children)
