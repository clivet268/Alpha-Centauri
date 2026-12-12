import api from './api'

export interface CreateReviewerResponse {
  asId: string
}

export const assignReviewer = (
  paperId: string,
  reviewerEmail: string,
  deadline: string,
) =>
  api.post<CreateReviewerResponse>('/reviewer/assign', { paperId, reviewerEmail, deadline });

export const withdrawReviewer = (
  assignmentId: string,
)=> api.delete<CreateReviewerResponse>(`/reviewer/withdraw`, {
  data: { assignmentId }
})

export interface GenerateReviewUrlResponse {
  url: string
  pin: string
}

export const generateReviewUrl = (assignmentId: string) =>
  api.post<GenerateReviewUrlResponse>('/reviewer/url', { assignmentId })
