import { DeleteOutlined, EditOutlined, ExperimentOutlined, PlusOutlined } from '@ant-design/icons'
import { App, Button, Card, Col, Input, Row, Select } from 'antd'
import type { TableColumnsType } from 'antd'
import type { FC } from 'react'
import { useState } from 'react'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { usePagePermission } from '@/hooks/usePagePermission'
import { useServerPagination } from '@/hooks/useServerPagination'
import { DataTable } from '@/components/ui/DataTable'
import { PageHeader } from '@/components/ui/PageHeader'
import { StatusBadge } from '@/components/ui/StatusBadge'
import type { TableActionItem } from '@/components/ui'
import { InspectionParametersDrawer } from '@/modules/production/components/InspectionParametersDrawer'
import type { RawMaterial } from '@/types/masters'
import { RawMaterialFormDrawer } from '../components/RawMaterialFormDrawer'
import { MASTER_STATUS_OPTIONS } from '../constants'
import { useDeleteRawMaterial, useRawMaterials } from '../hooks/useRawMaterials'
import { useMastersStore } from '../store/mastersStore'
import { getErrorMessage } from '@/api/client'

const getColumns = (): TableColumnsType<RawMaterial> => [
  { title: 'Code', dataIndex: 'code', key: 'code', width: 110 },
  {
    title: 'Name',
    key: 'name',
    render: (_, record) => (
      <div>
        <div style={{ fontWeight: 500 }}>{record.name}</div>
        <div style={{ fontSize: 12, color: 'rgba(0,0,0,0.45)' }}>{record.category}</div>
      </div>
    ),
  },
  { title: 'Material Grade', dataIndex: 'materialGrade', key: 'materialGrade' },
  { title: 'UOM', dataIndex: 'uom', key: 'uom', width: 90 },
  { title: 'Price', dataIndex: 'price', key: 'price', width: 100 },
  {
    title: 'Status',
    dataIndex: 'status',
    key: 'status',
    render: status => <StatusBadge status={status} />,
  },
]

interface RawMaterialRowActions {
  onEdit: (record: RawMaterial) => void
  onDelete: (record: RawMaterial) => void
  onInspectionParameters: (record: RawMaterial) => void
  can: { modify: boolean; delete: boolean }
}

const getRawMaterialActions = (
  record: RawMaterial,
  a: RawMaterialRowActions,
): TableActionItem[] => [
  {
    key: 'inspection',
    label: 'Inspection Parameters',
    icon: <ExperimentOutlined />,
    variant: 'accent',
    onClick: () => a.onInspectionParameters(record),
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

export const RawMaterialList: FC = () => {
  const { modal, message } = App.useApp()
  const { canWrite, canModify, canDelete } = usePagePermission()
  const [drawerState, setDrawerState] = useState<{ mode: 'add' } | { mode: 'edit'; id: string }>()
  const [inspectionItemId, setInspectionItemId] = useState<string>()
  const filters = useMastersStore(s => s.rawMaterialFilters)
  // Paged and searched (name/code) on ERP-BE. ERP-BE has no status filter for
  // items yet, so status still narrows the current page only.
  const search = useDebouncedValue(filters.search.trim(), 300)
  const { page, pageSize, paginationProps } = useServerPagination(20, search)
  const {
    data: rawMaterials = [],
    meta,
    isLoading,
  } = useRawMaterials(page, pageSize, true, true, search || undefined)
  const { mutateAsync: deleteRawMaterial } = useDeleteRawMaterial()
  const setFilter = useMastersStore(s => s.setRawMaterialFilter)
  const resetFilters = useMastersStore(s => s.resetRawMaterialFilters)

  const handleDelete = (record: RawMaterial) => {
    modal.confirm({
      title: 'Delete this raw material?',
      content: 'This action cannot be undone.',
      okText: 'Delete',
      okButtonProps: { danger: true },
      onOk: async () => {
        try {
          await deleteRawMaterial(record.id)
          message.success('Raw material deleted successfully')
        } catch (error) {
          message.error(getErrorMessage(error))
        }
      },
    })
  }

  const columns = getColumns()

  const rowActions: RawMaterialRowActions = {
    can: { modify: canModify, delete: canDelete },
    onEdit: record => setDrawerState({ mode: 'edit', id: record.id }),
    onDelete: handleDelete,
    onInspectionParameters: record => setInspectionItemId(record.id),
  }

  const filtered = rawMaterials.filter(r => {
    if (filters.status && r.status !== filters.status) return false
    return true
  })

  return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      <PageHeader
        title="Raw Materials"
        subtitle={`${filtered.length} of ${meta?.total ?? rawMaterials.length} raw materials`}
        breadcrumbs={[{ label: 'Masters', href: '/masters' }, { label: 'Raw Materials' }]}
        actions={
          canWrite ? (
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={() => setDrawerState({ mode: 'add' })}
            >
              Add Raw Material
            </Button>
          ) : undefined
        }
      >
        <Row gutter={[12, 12]} align="middle">
          <Col xs={24} sm={12} md={8}>
            <Input.Search
              placeholder="Search by name or code..."
              value={filters.search}
              onChange={e => setFilter('search', e.target.value)}
              allowClear
            />
          </Col>
          <Col xs={24} sm={8} md={4}>
            <Select
              placeholder="Status"
              value={filters.status}
              onChange={v => setFilter('status', v)}
              allowClear
              style={{ width: '100%' }}
              options={MASTER_STATUS_OPTIONS}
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
        <DataTable<RawMaterial>
          columns={columns}
          dataSource={filtered}
          pagination={paginationProps(meta?.total)}
          rowKey="id"
          loading={isLoading}
          totalLabel="raw materials"
          fillHeight
          rowActions={record => getRawMaterialActions(record, rowActions)}
          onRow={record => ({
            onClick: () => setDrawerState({ mode: 'edit', id: record.id }),
            style: { cursor: 'pointer' },
          })}
        />
      </Card>

      <RawMaterialFormDrawer
        open={!!drawerState}
        rawMaterialId={drawerState?.mode === 'edit' ? drawerState.id : undefined}
        onClose={() => setDrawerState(undefined)}
      />

      <InspectionParametersDrawer
        rawMaterial
        open={!!inspectionItemId}
        itemId={inspectionItemId}
        onClose={() => setInspectionItemId(undefined)}
      />
    </div>
  )
}
