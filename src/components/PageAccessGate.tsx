import { Button, Result } from 'antd'
import type { FC, ReactNode } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { usePagePermission } from '@/hooks/usePagePermission'
import { REPORTS } from '@/modules/reports/reportRegistry'
import { usePermissionStore } from '@/store/permissionStore'

/** Screens any signed-in user may open: the dashboard, the "coming soon"
 *  placeholder, the reports landing (it lists only what the user may open), and
 *  the item-masters hub. */
const isOpenPath = (pathname: string) =>
  pathname === '/' ||
  pathname === '/reports' ||
  pathname === '/masters/items' ||
  pathname.startsWith('/pending/')

/**
 * Shows "No access" instead of a screen the user isn't allowed to read, so
 * typing its URL neither renders it nor sends its requests (ERP-BE would refuse
 * them with a 403 anyway). Access comes from the sidebar menu ERP-BE re-sends on
 * every load. Until that has landed nothing is blocked: the backend still
 * enforces every request, and blocking on a missing menu would lock out
 * everyone whenever it is slow.
 */
export const PageAccessGate: FC<{ children: ReactNode }> = ({ children }) => {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const { canRead, isLoaded, isUngoverned } = usePagePermission()
  const modulePermissions = usePermissionStore(state => state.modulePermissions)

  if (!isLoaded || isOpenPath(pathname)) return children

  // A report page answers to its own report area, not whichever area the
  // /reports route happens to be mapped to.
  const slug = /^\/reports\/([^/]+)/.exec(pathname)?.[1]
  const report = slug ? REPORTS.find(r => r.slug === slug) : undefined
  const allowed = report ? !!modulePermissions[report.module]?.can.read : canRead || isUngoverned

  if (allowed) return children

  return (
    <Result
      status="403"
      title="No access"
      subTitle="You don't have permission to open this page. Ask an administrator if you need it."
      extra={
        <Button type="primary" onClick={() => navigate('/')}>
          Go to dashboard
        </Button>
      }
    />
  )
}
