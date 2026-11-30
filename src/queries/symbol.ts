// Query hooks cho Symbol

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import api from "@/utils/api"
import {
  Symbol,
  CreateSymbolDto,
  UpdateSymbolDto,
} from "@/models/symbol.model"
import { handleApiError } from "@/utils/error-handler"
import { PaginationResponse } from "@/models/pagination"

// Query keys
export const symbolKeys = {
  all: ["symbols"] as const,
  lists: () => [...symbolKeys.all, "list"] as const,
  list: (params: Record<string, unknown>) =>
    [...symbolKeys.lists(), { params }] as const,
  details: () => [...symbolKeys.all, "detail"] as const,
  detail: (id: number) => [...symbolKeys.details(), id] as const,
}

/**
 * Cấu trúc response thực tế của POST /symbols/search:
 * { success, data: Symbol[], meta, pagination: { total, page, limit, totalPages } }
 */
interface SymbolSearchResponse {
  data: Symbol[]
  total?: number
  page?: number
  limit?: number
  pagination?: {
    total: number
    page: number
    limit: number
    totalPages: number
  }
}

/**
 * Hook lấy danh sách ký hiệu có phân trang và tìm kiếm phía server (POST /symbols/search)
 * @param params - Tham số: page, limit, keyword, sort ("field:ASC|DESC"), status...
 */
export const useSymbolsQuery = (params?: Record<string, unknown>) => {
  const page = Number(params?.page) || 1
  const limit = Number(params?.limit) || 10

  // Bỏ các tham số rỗng để không gửi keyword/sort rỗng lên server
  const body: Record<string, unknown> = { ...params, page, limit }
  Object.keys(body).forEach((key) => {
    const value = body[key]
    if (value === undefined || value === null || value === "") delete body[key]
  })

  return useQuery<PaginationResponse<Symbol>>({
    queryKey: symbolKeys.list(body),
    queryFn: async () => {
      const response = await api.postRaw<SymbolSearchResponse>(
        "/symbols/search",
        body
      )

      const pagination = response.pagination
      const total = pagination?.total ?? response.total ?? 0
      const currentPage = pagination?.page ?? response.page ?? page
      const currentLimit = pagination?.limit ?? response.limit ?? limit

      return {
        data: {
          items: response.data || [],
          total,
          page: currentPage,
          limit: currentLimit,
          total_pages:
            pagination?.totalPages ?? Math.ceil(total / currentLimit),
          has_next: currentPage * currentLimit < total,
          has_prev: currentPage > 1,
        },
        status: 200,
        message: "Success",
        success: true,
      }
    },
    refetchOnMount: true,
    staleTime: 0,
  })
}

// Lấy thông tin ký hiệu theo ID
export const useSymbolQuery = (id: number) => {
  return useQuery({
    queryKey: ["symbol", id],
    queryFn: async () => {
      const response = await api.get<Symbol>(`/symbols/${id}`)
      return response
    },
    enabled: !!id,
  })
}

// Tạo mới ký hiệu
export const useCreateSymbolMutation = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (symbolData: CreateSymbolDto) => {
      const response = await api.postRaw<Symbol>("/symbols", symbolData)
      return response
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["symbols"] })
    },
    onError: (error: unknown) => {
      handleApiError(error, "Có lỗi xảy ra khi tạo ký hiệu")
    },
  })
}

// Cập nhật ký hiệu
export const useUpdateSymbolMutation = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({
      id,
      symbolData,
    }: {
      id: number
      symbolData: UpdateSymbolDto
    }) => {
      // Không truyền ID trong body request, chỉ truyền qua URL
      const response = await api.putRaw<Symbol>(`/symbols/${id}`, symbolData)
      return response
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["symbols"] })
      queryClient.invalidateQueries({ queryKey: ["symbol"] })
    },
    onError: (error: unknown) => {
      handleApiError(error, "Có lỗi xảy ra khi cập nhật ký hiệu")
    },
  })
}

// Xóa ký hiệu
export const useDeleteSymbolMutation = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: number) => {
      console.log("Calling DELETE API for symbol ID:", id)
      const response = await api.delete<void>(`/symbols/${id}`)
      console.log("DELETE API response:", response)
      return response
    },
    onSuccess: () => {
      console.log("Delete symbol successful, invalidating queries")
      queryClient.invalidateQueries({ queryKey: ["symbols"] })
    },
    onError: (error: unknown) => {
      handleApiError(error, "Có lỗi xảy ra khi xóa ký hiệu")
    },
  })
}
