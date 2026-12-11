import api from './api'

export interface CreatePaperResponse {
  paperId: string
}

export const addPaper = (
  issueId: string,
  title: string,
  doi: string,
) =>
  api.post<CreatePaperResponse>('/paper/add', { issueId, title, doi });

export const withdrawPaper = (
  paperId: string,
)=> api.delete<CreatePaperResponse>('/paper/withdraw', {
  data: { paperId }
})

export interface ClosePaperResponse {
  paperId: string
  closedAt: string
}

export const closePaper = (paperId: string) =>
  api.post<ClosePaperResponse>('/paper/close', { paperId })
