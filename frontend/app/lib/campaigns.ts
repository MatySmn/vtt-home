import { api, campaignPath } from './api'
import type { Campaign, CampaignSettings } from './types'

export function uploadCover(campaignId: string, file: File): Promise<void> {
  const form = new FormData()
  form.append('file', file)
  return api.post(`${campaignPath(campaignId)}/cover`, form)
}

export function removeCover(campaignId: string): Promise<void> {
  return api.delete(`${campaignPath(campaignId)}/cover`)
}

export function renameCampaign(campaignId: string, name: string): Promise<void> {
  return api.put(`${campaignPath(campaignId)}/name`, { name })
}

export function deleteCampaign(campaignId: string): Promise<void> {
  return api.delete(campaignPath(campaignId))
}

export function saveSettings(campaign: Campaign, settings: CampaignSettings): Promise<void> {
  return api.put(`${campaignPath(campaign.id)}/settings`, settings)
}

/** Whether a drag carries image files, so a drop target can react to it. */
export function draggingFiles(event: DragEvent): boolean {
  return Boolean(event.dataTransfer?.types.includes('Files'))
}
