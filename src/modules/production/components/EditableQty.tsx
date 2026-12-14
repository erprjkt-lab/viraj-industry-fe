import { EditOutlined } from '@ant-design/icons'
import { Button, Tooltip } from 'antd'
import type { FC } from 'react'
import './EditableQty.css'

export interface EditableQtyProps {
  value: number
  /** Omit to render the plain value (no permission, or the card is closed). */
  onEdit?: () => void
}

/** A job card's ordered qty with an edit pencil shown on hover. */
export const EditableQty: FC<EditableQtyProps> = ({ value, onEdit }) =>
  onEdit ? (
    <span className="erp-editable-qty">
      {value}
      <Tooltip title="Edit quantity">
        <Button
          className="erp-editable-qty__btn"
          type="text"
          size="small"
          icon={<EditOutlined />}
          aria-label="Edit quantity"
          onClick={event => {
            event.stopPropagation()
            onEdit()
          }}
        />
      </Tooltip>
    </span>
  ) : (
    <>{value}</>
  )
