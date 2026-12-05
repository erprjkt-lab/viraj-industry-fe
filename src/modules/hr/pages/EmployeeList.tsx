import {
  DeleteOutlined,
  EditOutlined,
  ExportOutlined,
  EyeOutlined,
  PlusOutlined,
} from '@ant-design/icons'
import { App, Avatar, Button, Card, Col, Input, Row, Select, Space, theme as antTheme } from 'antd'
import type { TableColumnsType } from 'antd'
import type { FC } from 'react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { usePagePermission } from '@/hooks/usePagePermission'
import { useServerPagination } from '@/hooks/useServerPagination'
import { DataTable } from '@/components/ui/DataTable'
import { PageHeader } from '@/components/ui/PageHeader'
import { StatusBadge } from '@/components/ui/StatusBadge'
import type { TableActionItem } from '@/components/ui'
import type { Employee } from '@/types/hr'
import { EmployeeFormDrawer } from '../components/EmployeeFormDrawer'
import { EMPLOYEE_STATUS_OPTIONS } from '../constants'
import { useDeleteEmployee, useEmployees } from '../hooks/useEmployees'
import { useHRStore } from '../store/hrStore'
import { getDepartmentColor } from '../utils/departmentColor'
import { getErrorMessage } from '@/api/client'
import { listEmployees } from '@/api/employees'
import { fetchAllPages } from '@/api/fetchAllPages'
import { downloadCsv, toCsv } from '@/modules/reports/utils/exportCsv'

const getColumns = (colorTextDescription: string): TableColumnsType<Employee> => [
  {
    title: 'Employee',
    key: 'employee',
    render: (_, record) => (
      <Space>
        <Avatar
          src={record.avatar}
          size={36}
          style={{ backgroundColor: getDepartmentColor(record.departmentId) }}
        >
          {record.fullName.charAt(0)}
        </Avatar>
        <div>
          <div style={{ fontWeight: 500 }}>{record.fullName}</div>
          <div style={{ fontSize: 12, color: colorTextDescription }}>{record.employeeId}</div>
        </div>
      </Space>
    ),
  },
  {
    title: 'Department',
    dataIndex: 'departmentName',
    key: 'department',
  },
  {
    title: 'Designation',
    dataIndex: 'designationName',
    key: 'designation',
  },
  {
    title: 'Status',
    dataIndex: 'status',
    key: 'status',
    render: status => <StatusBadge status={status ?? 'active'} />,
  },
]

interface EmployeeRowActions {
  onView: (record: Employee) => void
  onEdit: (record: Employee) => void
  onDelete: (record: Employee) => void
  can: { modify: boolean; delete: boolean }
}

const getEmployeeActions = (record: Employee, a: EmployeeRowActions): TableActionItem[] => [
  {
    key: 'view',
    label: 'View',
    icon: <EyeOutlined />,
    variant: 'default',
    onClick: () => a.onView(record),
  },
  {
    key: 'edit',
    label: 'Edit',
    icon: <EditOutlined />,
    variant: 'primary',
    hidden: !a.can.modify,
    onClick: () => a.onEdit(record),
  },
  {
    key: 'delete',
    label: 'Delete',
    icon: <DeleteOutlined />,
    variant: 'danger',
    danger: true,
    hidden: !a.can.delete,
    onClick: () => a.onDelete(record),
  },
]

export const EmployeeList: FC = () => {
  const navigate = useNavigate()
  const { modal, message } = App.useApp()
  const { canWrite, canModify, canDelete } = usePagePermission()
  const { token } = antTheme.useToken()
  const [drawerState, setDrawerState] = useState<{ mode: 'add' } | { mode: 'edit'; id: string }>()
  const { employeeListFilters, setFilter, resetFilters } = useHRStore()
  // Paged and searched (name/email/username) on ERP-BE; typing waits for a pause
  // instead of firing a request per keystroke. ERP-BE has no status or
  // department filter on this list yet, so those narrow the current page only.
  const search = useDebouncedValue(employeeListFilters.search.trim(), 300)
  // Status and department are filtered on ERP-BE too, so they cover every page.
  const serverFilters = {
    status: employeeListFilters.status,
    departmentId: employeeListFilters.departmentId,
  }
  const { page, pageSize, paginationProps } = useServerPagination(
    20,
    `${search}|${serverFilters.status ?? ''}|${serverFilters.departmentId ?? ''}`,
  )
  const {
    data: employees = [],
    meta,
    isLoading,
  } = useEmployees(page, pageSize, { search: search || undefined }, serverFilters)
  const { mutateAsync: deleteEmployee } = useDeleteEmployee()

  const handleDelete = (record: Employee) => {
    modal.confirm({
      title: 'Delete this employee?',
      content: 'This action cannot be undone.',
      okText: 'Delete',
      okButtonProps: { danger: true },
      onOk: async () => {
        try {
          await deleteEmployee(Number(record.id))
          message.success('Employee deleted successfully')
        } catch (error) {
          message.error(getErrorMessage(error))
        }
      },
    })
  }

  // Exports every employee matching the current search and filters — all pages,
  // not just the one on screen — as a CSV.
  const [exporting, setExporting] = useState(false)
  const handleExport = async () => {
    setExporting(true)
    try {
      const rows = await fetchAllPages(nextPage =>
        listEmployees(nextPage, search || undefined, 200, serverFilters),
      )
      const csv = toCsv(rows, [
        { header: 'Employee Code', value: row => row.employee_code },
        { header: 'Name', value: row => row.employee_name || row.name },
        { header: 'Email', value: row => row.email },
        { header: 'Mobile', value: row => row.phone_number },
        { header: 'Department', value: row => row.department_name },
        { header: 'Designation', value: row => row.designation_name },
        { header: 'Shift', value: row => row.shift_name },
        { header: 'Joining Date', value: row => row.joining_date },
        { header: 'Status', value: row => row.status },
      ])
      downloadCsv(`employees-${new Date().toISOString().slice(0, 10)}.csv`, csv)
    } catch (error) {
      message.error(getErrorMessage(error))
    } finally {
      setExporting(false)
    }
  }

  const columns = getColumns(token.colorTextDescription)

  const rowActions: EmployeeRowActions = {
    onView: record => navigate(`/hr/employees/${record.id}`),
    onEdit: record => setDrawerState({ mode: 'edit', id: record.id }),
    onDelete: handleDelete,
    can: { modify: canModify, delete: canDelete },
  }

  const filtered = employees

  return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      <PageHeader
        title="Employees"
        subtitle={`${filtered.length} of ${meta?.total ?? employees.length} employees`}
        breadcrumbs={[{ label: 'HR', href: '/hr' }, { label: 'Employees' }]}
        actions={
          <>
            <Button icon={<ExportOutlined />} loading={exporting} onClick={handleExport}>
              Export
            </Button>
            {canWrite && (
              <Button
                type="primary"
                icon={<PlusOutlined />}
                onClick={() => setDrawerState({ mode: 'add' })}
              >
                Add Employee
              </Button>
            )}
          </>
        }
      >
        <Row gutter={[12, 12]} align="middle">
          <Col xs={24} sm={12} md={8}>
            <Input.Search
              placeholder="Search by name or ID..."
              value={employeeListFilters.search}
              onChange={e => setFilter('search', e.target.value)}
              allowClear
            />
          </Col>
          <Col xs={24} sm={8} md={4}>
            <Select
              placeholder="Status"
              value={employeeListFilters.status}
              onChange={v => setFilter('status', v)}
              allowClear
              style={{ width: '100%' }}
              options={EMPLOYEE_STATUS_OPTIONS}
            />
          </Col>
          <Col>
            <Button onClick={resetFilters}>Clear filters</Button>
          </Col>
        </Row>
      </PageHeader>

      <Card
        style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}
        styles={{
          body: { flex: 1, minHeight: 0, padding: 0, display: 'flex', flexDirection: 'column' },
        }}
      >
        <DataTable<Employee>
          columns={columns}
          dataSource={filtered}
          rowKey="id"
          loading={isLoading}
          totalLabel="employees"
          pagination={paginationProps(meta?.total)}
          fillHeight
          rowActions={record => getEmployeeActions(record, rowActions)}
          onRow={record => ({
            onClick: () => navigate(`/hr/employees/${record.id}`),
            style: { cursor: 'pointer' },
          })}
        />
      </Card>

      <EmployeeFormDrawer
        open={!!drawerState}
        employeeId={drawerState?.mode === 'edit' ? drawerState.id : undefined}
        onClose={() => setDrawerState(undefined)}
      />
    </div>
  )
}
