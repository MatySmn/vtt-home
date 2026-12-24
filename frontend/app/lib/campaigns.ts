import { api, campaignPath, imageForm } from './api'
import type { ImageSource } from './api'
import type { Campaign, CampaignSettings } from './types'

export function uploadCover(campaignId: string, source: ImageSource, signal?: AbortSignal): Promise<void> {
  return api.post(`${campaignPath(campaignId)}/cover`, imageForm(source), signal)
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
