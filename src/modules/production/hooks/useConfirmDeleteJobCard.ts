import { App } from 'antd'
import { getErrorMessage } from '@/api/client'
import type { JobCard } from '@/types/production'
import { useDeleteJobCard } from './useJobCards'

/** Same rule as ERP-BE: a card can go only until its first production log. */
export const isJobCardDeletable = (jobCard: Pick<JobCard, 'status'>) => jobCard.status === 'draft'

/** Asks first, then deletes. A refusal from ERP-BE is shown as-is. */
export function useConfirmDeleteJobCard(onDeleted?: () => void) {
  const { message, modal } = App.useApp()
  const { mutateAsync: remove } = useDeleteJobCard()

  return (jobCard: JobCard) =>
    modal.confirm({
      title: `Delete ${jobCard.jobCardNumber}?`,
      content: `${jobCard.itemName} · ${jobCard.orderedQty} ordered. Production has not started on this job card.`,
      okText: 'Delete',
      okButtonProps: { danger: true },
      onOk: async () => {
        try {
          await remove(jobCard.id)
          message.success(`${jobCard.jobCardNumber} deleted`)
          onDeleted?.()
        } catch (error) {
          message.error(getErrorMessage(error))
        }
      },
    })
}
