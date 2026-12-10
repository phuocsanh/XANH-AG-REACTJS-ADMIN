import React, { useEffect, useState } from "react"
import type { Dayjs } from "dayjs"
import { useInfiniteQuery, useQuery } from "@tanstack/react-query"
import { useNavigate, useLocation } from "react-router-dom"
import {
  Button,
  message,
  Form,
  Spin,
  Alert,
  Typography,
  Card,
  Popover,
  Checkbox,
  DatePicker,
  Input,
  Modal,
  Select,
  Space,
  Table,
  Tag,
} from "antd"
import {
  SaveOutlined,
  PlusOutlined,
  DeleteOutlined,
  ArrowLeftOutlined,
  SmileOutlined,
} from "@ant-design/icons"
import { useFormGuard } from "@/hooks/use-form-guard"
import { Sparkles } from "lucide-react"
import { useForm, useFieldArray, useWatch, FormProvider, Controller } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import {
  FormField,
  FormFieldNumber,
  FormComboBox,
  FormImageUpload,
} from "@/components/form"
import { useEditor, EditorContent } from "@tiptap/react"
import StarterKit from "@tiptap/starter-kit"
import Underline from "@tiptap/extension-underline"
import { UploadFile, UploadFileStatus } from "antd/lib/upload/interface"

import {
  useProductQuery,
  useUpdateProductMutation,
  useCreateProductMutation,
} from "../../../queries/product"
import {
  Product,
  ProductFormProps,
  ProductUnitConversion,
  ProductComponent,
} from "../../../models/product.model"
import {
  productFormSchema,
  ProductFormValues,
  ConvertedProductValues,
  defaultProductFormValues,
} from "./form-config"
import { useUnitsQuery } from "@/queries/unit"
import { BASE_STATUS } from "@/constant/base-status"
import { ProductType } from "@/models/product-type.model"
// Thêm import cho symbol
import { Symbol } from "@/models/symbol.model"
import { ProductSubtype } from "@/models/product-subtype.model"
import ProductComparisonPanel from "@/pages/products/components/ProductComparisonPanel"
import AdjustStockModal from "./AdjustStockModal"
import { useProductsQuery } from "@/queries/product"
import { UPLOAD_TYPES } from "@/services/upload.service"
// Thêm import cho ImageAnalyzer
import {
  ImageAnalyzer,
  ExtractedProductData,
} from "@/components/image-analyzer"
import ImageStudio from "@/components/image-studio/image-studio"
import { useUploadImageMutation } from "@/queries/upload"
import { UploadType } from "@/services/upload.service"
import api from "@/utils/api"
import { hasPermission } from "@/utils/permission"
import { useAppStore } from "@/stores/store"
import { useSeasonsQuery } from "@/queries/season"
import {
  ProductRewardSyncPreview,
  useApplyProductRewardSync,
  usePreviewProductRewardSync,
} from "@/queries/product"
import ProductUnitConversionTable from "./ProductUnitConversionTable"
import ProductBOMTable from "./ProductBOMTable"
import EmojiPicker, { EmojiClickData } from "emoji-picker-react"

interface ProductFormPagedResponse<T> {
  data: T[]
  total: number
  limit: number
  pagination?: { total?: number; limit?: number }
}
import { imageAnalyzerService } from "@/services/image-analyzer.service"

const { Title } = Typography

// TiptapEditor component
const TiptapEditor: React.FC<{
  content: string
  onChange: (content: string) => void
}> = ({ content, onChange }) => {
  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: {
          levels: [2, 3],
        },
      }),
      Underline.configure(),
    ],
    content: content,
    onUpdate: ({ editor }) => {
      onChange(editor.getHTML())
    },
  })

  // Update editor content when content prop changes
  useEffect(() => {
    if (editor && content && editor.getHTML() !== content) {
      editor.commands.setContent(content)
    }
  }, [content, editor])

  if (!editor) {
    return null
  }

  const commonEmojis = [
    "⚡",
    "⭐",
    "✅",
    "🌿",
    "🐛",
    "🌱",
    "💊",
    "🛡️",
    "🚀",
    "🌾",
    "🍎",
    "📌",
    "✨",
    "🔥",
  ]

  const ToolbarButton = React.forwardRef<
    HTMLButtonElement,
    {
      onClick?: () => void
      isActive?: boolean
      children: React.ReactNode
      title?: string
      [key: string]: any
    }
  >(({ onClick, isActive = false, children, title, ...props }, ref) => (
    <button
      type='button'
      ref={ref}
      onClick={onClick}
      title={title}
      {...props}
      style={{
        padding: "4px 10px",
        border: "1px solid #d9d9d9",
        borderRadius: "4px",
        backgroundColor: isActive ? "#10b981" : "#fff",
        color: isActive ? "#fff" : "#374151",
        cursor: "pointer",
        fontSize: "13px",
        fontWeight: "600",
        transition: "all 0.2s",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        minWidth: "32px",
        height: "32px",
        ...props.style,
      }}
      onMouseOver={(e) => {
        if (!isActive) e.currentTarget.style.backgroundColor = "#f3f4f6"
        props.onMouseOver?.(e)
      }}
      onMouseOut={(e) => {
        if (!isActive) e.currentTarget.style.backgroundColor = "#fff"
        props.onMouseOut?.(e)
      }}
    >
      {children}
    </button>
  ))

  return (
    <div
      style={{
        border: "1px solid #d9d9d9",
        borderRadius: "8px",
        overflow: "hidden",
        boxShadow: "0 1px 2px rgba(0,0,0,0.05)",
      }}
    >
      {/* Toolbar */}
      <div
        style={{
          borderBottom: "1px solid #d9d9d9",
          padding: "8px",
          display: "flex",
          flexWrap: "wrap",
          gap: "6px",
          backgroundColor: "#f9fafb",
        }}
      >
        <ToolbarButton
          onClick={() =>
            editor.chain().focus().toggleHeading({ level: 2 }).run()
          }
          isActive={editor.isActive("heading", { level: 2 })}
          title='Tiêu đề lớn (H2)'
        >
          H2
        </ToolbarButton>
        <ToolbarButton
          onClick={() =>
            editor.chain().focus().toggleHeading({ level: 3 }).run()
          }
          isActive={editor.isActive("heading", { level: 3 })}
          title='Tiêu đề vừa (H3)'
        >
          H3
        </ToolbarButton>
        <div
          style={{
            width: "1px",
            height: "24px",
            backgroundColor: "#d1d5db",
            margin: "4px 2px",
          }}
        />
        <ToolbarButton
          onClick={() => editor.chain().focus().toggleBold().run()}
          isActive={editor.isActive("bold")}
          title='In đậm'
        >
          B
        </ToolbarButton>
        <ToolbarButton
          onClick={() => editor.chain().focus().toggleItalic().run()}
          isActive={editor.isActive("italic")}
          title='In nghiêng'
        >
          I
        </ToolbarButton>
        <ToolbarButton
          onClick={() => editor.chain().focus().toggleUnderline().run()}
          isActive={editor.isActive("underline")}
          title='Gạch chân'
        >
          U
        </ToolbarButton>
        <div
          style={{
            width: "1px",
            height: "24px",
            backgroundColor: "#d1d5db",
            margin: "4px 2px",
          }}
        />
        <ToolbarButton
          onClick={() => editor.chain().focus().toggleBulletList().run()}
          isActive={editor.isActive("bulletList")}
          title='Danh sách dấu chấm'
        >
          • List
        </ToolbarButton>
        <div
          style={{
            width: "1px",
            height: "24px",
            backgroundColor: "#d1d5db",
            margin: "4px 2px",
          }}
        />

        {/* Emoji Picker Library */}
        <Popover
          content={
            <EmojiPicker
              onEmojiClick={(emojiData: EmojiClickData) => {
                editor.chain().focus().insertContent(emojiData.emoji).run()
              }}
              autoFocusSearch={false}
              width={350}
              height={400}
            />
          }
          trigger='click'
          placement='bottomLeft'
          overlayInnerStyle={{ padding: 0 }}
        >
          <ToolbarButton onClick={() => {}} title='Tất cả Emoji'>
            <SmileOutlined style={{ fontSize: "18px" }} />
          </ToolbarButton>
        </Popover>

        <div
          style={{
            width: "1px",
            height: "24px",
            backgroundColor: "#d1d5db",
            margin: "4px 2px",
          }}
        />

        {/* Emoji Quick Picker (Nông nghiệp) */}
        <div
          style={{
            display: "flex",
            gap: "4px",
            alignItems: "center",
            marginLeft: "4px",
          }}
        >
          <span
            style={{ fontSize: "11px", color: "#9ca3af", marginRight: "4px" }}
          >
            Nhanh:
          </span>
          {commonEmojis.map((emoji) => (
            <button
              key={emoji}
              type='button'
              onClick={() => editor.chain().focus().insertContent(emoji).run()}
              style={{
                padding: "2px",
                border: "none",
                background: "none",
                cursor: "pointer",
                fontSize: "18px",
                borderRadius: "4px",
                transition: "transform 0.1s",
              }}
              onMouseOver={(e) =>
                (e.currentTarget.style.transform = "scale(1.2)")
              }
              onMouseOut={(e) => (e.currentTarget.style.transform = "scale(1)")}
            >
              {emoji}
            </button>
          ))}
        </div>
      </div>
      {/* Editor Content */}
      <div
        style={{ minHeight: "200px", padding: "16px", backgroundColor: "#fff" }}
        className='tiptap-content'
      >
        <EditorContent editor={editor} />
      </div>
      <style>{`
        .tiptap-content .ProseMirror:focus {
          outline: none;
        }
        .tiptap-content .ProseMirror h2 {
          font-size: 1.5rem;
          font-weight: bold;
          margin-top: 1rem;
          margin-bottom: 0.5rem;
        }
        .tiptap-content .ProseMirror h3 {
          font-size: 1.25rem;
          font-weight: bold;
          margin-top: 0.8rem;
          margin-bottom: 0.4rem;
        }
        .tiptap-content .ProseMirror ul {
          padding-left: 1.5rem;
          list-style-type: disc;
          margin: 0.5rem 0;
        }
      `}</style>
    </div>
  )
}

const ProductForm: React.FC<ProductFormProps> = (props) => {
  const { isEdit = false, productId } = props
  const {
    control,
    handleSubmit,
    watch,
    reset,
    setValue,
    getValues,
    formState: { isDirty },
  } = useForm<ProductFormValues>({
    resolver: zodResolver(productFormSchema),
    defaultValues: defaultProductFormValues,
  })

  // Field array cho thuộc tính động
  const {
    fields: attributeFields,
    append: appendAttribute,
    remove: removeAttribute,
  } = useFieldArray({
    control,
    name: "attribute_list" as const,
  })

  const navigate = useNavigate()
  const location = useLocation()
  const [loading, setLoading] = useState(false)
  const [initialLoading, setInitialLoading] = useState(false)

  const [description, setDescription] = useState("")
  const [notes, setNotes] = useState("") // State cho Ghi chú (rich text)
  const [mechanism, setMechanism] = useState("") // State cho Cơ chế tác động (rich text)

  // State cho tính năng kiểm tra trùng tên sản phẩm
  const [duplicateProducts, setDuplicateProducts] = useState<Product[]>([])
  const [isCheckingDuplicate, setIsCheckingDuplicate] = useState(false)

  // State cho AI Image Studio
  const [studioVisible, setStudioVisible] = useState(false)
  const [adjustModalVisible, setAdjustModalVisible] = useState(false)
  const [rewardSyncModalVisible, setRewardSyncModalVisible] = useState(false)
  const [rewardSyncSeasonId, setRewardSyncSeasonId] = useState<number>()
  const [rewardSyncDateRange, setRewardSyncDateRange] = useState<
    [Dayjs | null, Dayjs | null] | null
  >(null)
  const [rewardSyncReason, setRewardSyncReason] = useState("")
  const [rewardSyncPreview, setRewardSyncPreview] = useState<ProductRewardSyncPreview | null>(null)
  const [isSubmitSuccess, setIsSubmitSuccess] = useState(false) // State để đánh dấu đã submit thành công
  const [generatingWebName, setGeneratingWebName] = useState(false) // AI generate web name loading
  const uploadMutation = useUploadImageMutation()
  const previewRewardSyncMutation = usePreviewProductRewardSync()
  const applyRewardSyncMutation = useApplyProductRewardSync()
  const currentUser = useAppStore((state) => state.userInfo)
  const canSyncRewardPolicy = hasPermission(currentUser, "sales:manage")
  const rewardSyncSeasonsQuery = useSeasonsQuery({ page: 1, limit: 200 })

  // Watch form values
  const watchedName = watch("name")
  const watchedTradeName = watch("trade_name")
  const watchedQuantity = watch("quantity") || 0
  const watchedExcludeFromReward = watch("exclude_from_reward")

  // Xác định ID sản phẩm để sử dụng từ props
  const currentProductId = productId ? parseInt(productId) : 0

  // Sử dụng query hooks thay vì service
  const { data: productData, isLoading: productLoading } =
    useProductQuery(currentProductId)
  const updateProductMutation = useUpdateProductMutation()
  const createProductMutation = useCreateProductMutation()

  const productTypesQuery = useInfiniteQuery({
    queryKey: ["productTypes", "product-form"],
    queryFn: async ({ pageParam }) => api.postRaw<ProductFormPagedResponse<ProductType>>("/product-types/search", { page: pageParam, limit: 20 }),
    initialPageParam: 1,
    getNextPageParam: (lastPage, pages) => {
      const total = lastPage.pagination?.total ?? lastPage.total ?? 0
      const limit = lastPage.pagination?.limit ?? lastPage.limit ?? 20
      return pages.length * limit < total ? pages.length + 1 : undefined
    },
  })
  const productSubtypesQuery = useInfiniteQuery({
    queryKey: ["productSubtypes", "product-form"],
    queryFn: async ({ pageParam }) => api.postRaw<ProductFormPagedResponse<ProductSubtype>>("/product-subtype/search", { page: pageParam, limit: 20 }),
    initialPageParam: 1,
    getNextPageParam: (lastPage, pages) => {
      const total = lastPage.pagination?.total ?? lastPage.total ?? 0
      const limit = lastPage.pagination?.limit ?? lastPage.limit ?? 20
      return pages.length * limit < total ? pages.length + 1 : undefined
    },
  })
  const symbolsQuery = useInfiniteQuery({
    queryKey: ["symbols", "product-form"],
    queryFn: async ({ pageParam }) => api.postRaw<ProductFormPagedResponse<Symbol>>("/symbols/search", { page: pageParam, limit: 20 }),
    initialPageParam: 1,
    getNextPageParam: (lastPage, pages) => {
      const total = lastPage.pagination?.total ?? lastPage.total ?? 0
      const limit = lastPage.pagination?.limit ?? lastPage.limit ?? 20
      return pages.length * limit < total ? pages.length + 1 : undefined
    },
  })
  const productTypes = { data: { items: productTypesQuery.data?.pages.flatMap((page) => page.data ?? []) ?? [] } }
  const productSubtypes = { data: { items: productSubtypesQuery.data?.pages.flatMap((page) => page.data ?? []) ?? [] } }
  const symbols = { data: { items: symbolsQuery.data?.pages.flatMap((page) => page.data ?? []) ?? [] } }
  const selectedTypeId = watch("type")
  const selectedProductTypeQuery = useQuery({
    queryKey: ["productTypes", "detail", selectedTypeId],
    queryFn: async () => api.get<ProductType>(`/product-types/${selectedTypeId}`),
    enabled: Boolean(selectedTypeId) && !productTypes.data.items.some((type) => Number(type.id) === Number(selectedTypeId)),
  })
  const productTypeOptions = productTypes.data.items.map((type) => ({
    label: type.name,
    value: type.id,
  }))
  if (selectedProductTypeQuery.data && !productTypes.data.items.some((type) => Number(type.id) === Number(selectedTypeId))) {
    productTypeOptions.push({
      label: selectedProductTypeQuery.data.name,
      value: selectedProductTypeQuery.data.id,
    })
  }
  const { data: units } = useUnitsQuery()
  // Thêm query cho symbols
  // Thêm query cho danh sách sản phẩm
  const { data: allProducts } = useProductsQuery({ offset: 0, limit: 1000 })

  // Kiểm tra dirty cho cả form và nội dung rich text
  // Lưu ý: Chỉ coi là dirty nếu dữ liệu thực sự khác với dữ liệu ban đầu từ API (nếu đang ở mode Edit)
  const productItemData =
    productData && "data" in (productData as any)
      ? (productData as any).data
      : productData
  const isFormDirty =
    isDirty ||
    (isEdit && productItemData
      ? description !== (productItemData as any)?.description ||
        notes !== (productItemData as any)?.notes ||
        mechanism !== (productItemData as any)?.mechanism
      : description !== "" ||
        (notes !== "" && notes !== "<p></p>") ||
        (mechanism !== "" && mechanism !== "<p></p>"))

  const savedExcludeFromReward = productItemData?.exclude_from_reward === true
  const hasUnsavedRewardPolicyChange =
    watchedExcludeFromReward !== savedExcludeFromReward
  const rewardSyncFilter = () => ({
    product_id: currentProductId,
    exclude_from_reward: savedExcludeFromReward,
    ...(rewardSyncSeasonId ? { season_id: rewardSyncSeasonId } : {}),
    ...(rewardSyncDateRange?.[0]
      ? { from_date: rewardSyncDateRange[0].format("YYYY-MM-DD") }
      : {}),
    ...(rewardSyncDateRange?.[1]
      ? { to_date: rewardSyncDateRange[1].format("YYYY-MM-DD") }
      : {}),
  })

  const handlePreviewRewardSync = async () => {
    if (
      !rewardSyncSeasonId &&
      (!rewardSyncDateRange?.[0] || !rewardSyncDateRange?.[1])
    ) {
      message.warning("Vui lòng chọn mùa vụ hoặc khoảng ngày bán để xem trước.")
      return
    }
    try {
      const preview = await previewRewardSyncMutation.mutateAsync(rewardSyncFilter())
      setRewardSyncPreview(preview)
    } catch (error) {
      console.error("Không thể xem trước đồng bộ tích lũy:", error)
      message.error(error instanceof Error ? error.message : "Không thể xem trước đồng bộ tích lũy.")
    }
  }

  const handleApplyRewardSync = async () => {
    if (!rewardSyncPreview || rewardSyncReason.trim().length < 5) return
    try {
      const result = await applyRewardSyncMutation.mutateAsync({
        ...rewardSyncFilter(),
        invoice_ids: rewardSyncPreview.invoice_ids,
        preview_signature: rewardSyncPreview.preview_signature,
        reason: rewardSyncReason.trim(),
      })
      message.success(
        `Đã đồng bộ ${result.updated_item_count} dòng hàng trên ${result.invoice_count} hóa đơn. Mã đối soát: ${result.adjustment_id}`,
      )
      setRewardSyncModalVisible(false)
      setRewardSyncPreview(null)
      setRewardSyncReason("")
    } catch (error) {
      console.error("Không thể áp dụng đồng bộ tích lũy:", error)
      message.error(error instanceof Error ? error.message : "Không thể áp dụng đồng bộ tích lũy.")
    }
  }

  const rewardSyncInvoiceColumns = [
    { title: "Mã HĐ", dataIndex: "invoice_code", key: "invoice_code", fixed: "left" as const },
    {
      title: "Ngày bán",
      dataIndex: "sale_date",
      key: "sale_date",
      render: (value: string) => new Date(value).toLocaleDateString("vi-VN"),
    },
    { title: "Khách hàng", dataIndex: "customer_name", key: "customer_name" },
    {
      title: "Tiền dòng hàng",
      dataIndex: "product_line_value",
      key: "product_line_value",
      render: (value: number) => `${Number(value).toLocaleString("vi-VN")} đ`,
    },
    {
      title: "Delta",
      dataIndex: "delta",
      key: "delta",
      render: (value: number) => <Tag color={value < 0 ? "red" : value > 0 ? "green" : "default"}>{Number(value).toLocaleString("vi-VN")} đ</Tag>,
    },
  ]

  const { confirmExit } = useFormGuard(isFormDirty && !isSubmitSuccess)

  const watchedUnitId = useWatch({
    control,
    name: "unit_id",
  })

  const unitsList = (units as any)?.data?.items || []
  const mainUnitName =
    unitsList.find((u: any) => u.id === watchedUnitId)?.name || ""

  // ✅ THEO DÕI GIÁ TRỊ ĐỂ TÍNH QUY ĐỔI SANG BAO
  const watchedConversions =
    useWatch({ control, name: "unit_conversions" }) || []
  const watchedPrice = useWatch({ control, name: "price" })
  const watchedCreditPrice = useWatch({ control, name: "credit_price" })
  const watchedTaxPrice = useWatch({ control, name: "tax_selling_price" })
  const watchedQty = useWatch({ control, name: "quantity" })
  const watchedTaxQty = useWatch({ control, name: "taxable_quantity_stock" })
  const watchedAvgCost = useWatch({ control, name: "average_cost_price" })
  const watchedCostingMethod = useWatch({ control, name: "costing_method" })
  const watchedCashCost = useWatch({ control, name: "cash_cost_price" })
  const watchedCreditCostPrice = useWatch({
    control,
    name: "credit_cost_price",
  })
  const watchedAvgVatInput = useWatch({
    control,
    name: "average_vat_input_cost",
  })

  // Tìm hệ số quy đổi của Bao (quét kỹ tên đơn vị)
  const baoConversion = watchedConversions.find((c: any) => {
    // Ưu tiên tìm trong snapshot hoặc bảng unitsList hệ thống
    const uName =
      c.unit_name || unitsList.find((u: any) => u.id === c.unit_id)?.name || ""
    return uName.toLowerCase().includes("bao")
  })

  const baoFactor = baoConversion
    ? Number(baoConversion.conversion_factor)
    : null
  const baoName =
    baoConversion?.unit_name ||
    unitsList.find((u: any) => u.id === baoConversion?.unit_id)?.name ||
    "Bao"

  // Hàm helper để render nhãn quy đổi chính xác
  const renderConversionHint = (value: any, isPrice: boolean = true) => {
    if (!baoFactor || !value || value === "0") return null
    const rawValue = String(value).replace(/[^0-9.]/g, "")
    const numValue = parseFloat(rawValue)

    if (isNaN(numValue) || numValue === 0) return null

    if (isPrice) {
      const total = numValue * baoFactor
      return (
        <span
          style={{
            color: "#10b981",
            fontSize: "11px",
            fontWeight: "bold",
            marginLeft: "8px",
            backgroundColor: "#ecfdf5",
            padding: "1px 8px",
            borderRadius: "4px",
            border: "1px solid #d1fae5",
            whiteSpace: "nowrap",
          }}
        >
          {total.toLocaleString("vi-VN")} đ/{baoName}
        </span>
      )
    } else {
      const total = numValue / baoFactor
      return (
        <span
          style={{
            color: "#10b981",
            fontSize: "11px",
            fontWeight: "bold",
            marginLeft: "8px",
            backgroundColor: "#ecfdf5",
            padding: "1px 8px",
            borderRadius: "4px",
            border: "1px solid #d1fae5",
            whiteSpace: "nowrap",
          }}
        >
          {new Intl.NumberFormat("vi-VN", {
            minimumFractionDigits: 0,
            maximumFractionDigits: 2,
          }).format(total)}{" "}
          {baoName}
        </span>
      )
    }
  }

  useEffect(() => {
    if (isEdit && productData && !productLoading) {
      try {
        setInitialLoading(true)

        // Lấy dữ liệu từ response
        let productItem: any = productData
        if (productData && "data" in (productData as any)) {
          productItem = (productData as any).data
        }

        if (!productItem) {
          throw new Error("Không tìm thấy thông tin sản phẩm")
        }

        // Hàm tiện ích để chuẩn hóa một URL thành đối tượng file cho Upload component
        const normalizeFile = (url: string, index: number): UploadFile => ({
          uid: `${index}-${url}`,
          name: url.substring(url.lastIndexOf("/") + 1),
          status: "done" as UploadFileStatus,
          url: url,
        })

        // Hàm tiện ích để chuẩn hóa một mảng các URL thành mảng các đối tượng file
        const normalizeFileList = (
          urls: string[] | undefined,
        ): UploadFile[] => {
          if (!urls) return []
          return urls.map((url, index) => normalizeFile(url, index))
        }

        // Reset form với dữ liệu sản phẩm
        reset({
          name: productItem.name?.trim() || "",
          trade_name:
            productItem.trade_name?.trim() || productItem.name?.trim() || "",
          volume: productItem.volume?.trim() || "",
          price: String(productItem.price || ""),
          credit_price: String(productItem.credit_price || ""), // Giá bán nợ
          tax_selling_price: String(productItem.tax_selling_price || ""), // Giá bán khai thuế
          type: productItem.type || undefined,
          quantity: productItem.quantity || 0,
          attributes: productItem.attributes || {},
          unit_id: productItem.unit_id
            ? Number(productItem.unit_id)
            : undefined, // Đơn vị tính
          sub_types: productItem.sub_product_type || [], // Loại phụ sản phẩm
          symbol_id: productItem.symbol_id
            ? Number(productItem.symbol_id)
            : undefined,
          discount: productItem.discount || "",
          status: productItem.status || "active",
          thumb: productItem.thumb ? [normalizeFile(productItem.thumb, 0)] : [], // Ảnh đại diện
          pictures: normalizeFileList(productItem.pictures), // Danh sách ảnh
          videos: productItem.videos || [], // Danh sách video
          description: productItem.description || "", // Mô tả
          profit_margin_percent: String(
            productItem.profit_margin_percent || "",
          ), // Chuyển sang string
          average_cost_price: String(productItem.average_cost_price || ""), // Chuyển sang string
          costing_method: productItem.costing_method || "fixed",
          cash_cost_price: String(productItem.cash_cost_price || ""),
          credit_cost_price: String(productItem.credit_cost_price || ""),
          average_vat_input_cost: String(
            productItem.average_vat_input_cost || "",
          ), // Giá nhập TB VAT
          ingredient: Array.isArray(productItem.ingredient)
            ? productItem.ingredient.join(", ")
            : productItem.ingredient || "", // Chuyển đổi mảng thành chuỗi
          notes: productItem.notes || "", // Ghi chú
          exclude_from_reward: productItem.exclude_from_reward === true,
          has_input_invoice:
            productItem.has_input_invoice !== undefined
              ? productItem.has_input_invoice
              : true, // Hóa đơn đầu vào
          taxable_quantity_stock: Number(
            productItem.taxable_quantity_stock || 0,
          ), // Ép kiểu number để tránh lỗi string từ database "0.00"
          is_sold_on_web:
            (productItem as any).is_sold_on_web !== undefined
              ? (productItem as any).is_sold_on_web
              : false,
          show_price_on_web:
            (productItem as any).show_price_on_web !== undefined
              ? (productItem as any).show_price_on_web
              : false, // Mặc định là "Giá liên hệ" nếu dữ liệu cũ chưa có giá trị
          web_name: (productItem as any).web_name || "",
          mechanism: productItem.mechanism || "", // Cơ chế tác động
          unit_conversions: (productItem.unit_conversions || []).map(
            (conv: ProductUnitConversion) => ({
              ...conv,
              unit_id: conv.unit_id ? Number(conv.unit_id) : undefined,
              conversion_factor:
                conv.conversion_factor !== undefined
                  ? Number(conv.conversion_factor)
                  : undefined,
            }),
          ),

          // Chuyển đổi attributes object thành array cho form
          attribute_list:
            productItem.attributes && typeof productItem.attributes === "object"
              ? Object.entries(productItem.attributes)
                  .filter(([key]) => key !== "unit") // Lọc bỏ trường unit vì đã có trường riêng
                  .map(([key, value]) => ({ key, value }))
              : [],

          components: (productItem.components || []).map(
            (comp: ProductComponent) => ({
              ...comp,
              quantity: comp.quantity !== undefined ? Number(comp.quantity) : 0,
            }),
          ),
        } as ProductFormValues)

        // Đặt giá trị cho mô tả, ghi chú và cơ chế tác động
        setDescription(productItem.description || "")
        setNotes(productItem.notes || "")
        setMechanism(productItem.mechanism || "")
      } catch (error) {
        console.error("Error fetching product:", error)
        message.error("Không thể tải thông tin sản phẩm")
      } finally {
        setInitialLoading(false)
      }
    }
  }, [isEdit, productData, productLoading, reset])

  // Reset form khi chuyển từ trang edit sang trang create
  useEffect(() => {
    if (!isEdit && !productLoading) {
      reset(defaultProductFormValues)
      setDescription("")
      setNotes("")
      setMechanism("")
    }
  }, [isEdit, productLoading, reset])

  // Kiểm tra trùng tên sản phẩm khi người dùng nhập tên (chỉ khi tạo mới)
  useEffect(() => {
    // Chỉ kiểm tra khi đang tạo mới (không phải edit)
    if (isEdit) {
      setDuplicateProducts([])
      return
    }

    // Debounce: Chỉ kiểm tra sau khi người dùng ngừng gõ 2 giây
    const timer = setTimeout(async () => {
      const tradeName = watchedTradeName?.trim()

      // Chỉ kiểm tra khi tên thương mại có ít nhất 2 ký tự.
      if (!tradeName || tradeName.length < 2) {
        setDuplicateProducts([])
        return
      }

      try {
        setIsCheckingDuplicate(true)

        // Import api từ utils
        const api = (await import("@/utils/api")).default

        // Tìm theo tên thương mại để cảnh báo trùng hiệu thuốc.
        const response = await api.postRaw<{
          success: boolean
          data: Product[]
          pagination: {
            total: number
            totalPages: number | null
          }
        }>("/products/search", {
          keyword: tradeName,
          limit: 10, // Tăng limit để tìm nhiều hơn
          page: 1,
        })

        // Lọc các sản phẩm có tên thương mại giống hoặc gần giống.
        const duplicates =
          response?.data?.filter((product: Product) => {
            const normalizedProductTradeName = (
              product as Product & { trade_name?: string }
            ).trade_name
              ?.toLowerCase()
              .trim()
            const normalizedInputTradeName = tradeName?.toLowerCase().trim()

            // Chỉ cảnh báo trùng hiệu thuốc / tên thương mại.
            const tradeNameMatch =
              normalizedInputTradeName &&
              (normalizedProductTradeName === normalizedInputTradeName ||
                normalizedProductTradeName?.includes(
                  normalizedInputTradeName,
                ))

            return tradeNameMatch
          }) || []

        setDuplicateProducts(duplicates)
      } catch (error) {
        console.error("❌ Lỗi khi kiểm tra trùng tên sản phẩm:", error)
        setDuplicateProducts([])
      } finally {
        setIsCheckingDuplicate(false)
      }
    }, 2000) // Debounce 2 giây

    return () => {
      clearTimeout(timer)
    }
  }, [watchedName, watchedTradeName, isEdit])

  // Render các thuộc tính sản phẩm động
  const renderProductAttributes = () => {
    return (
      <div className='mb-4 bg-gray-50 p-4 rounded-lg border border-gray-200'>
        <div className='flex justify-between items-center mb-4'>
          <h3 className='text-lg font-medium m-0'>Thuộc tính sản phẩm</h3>
          <Button
            type='dashed'
            onClick={() => appendAttribute({ key: "", value: "" })}
            icon={<PlusOutlined />}
          >
            Thêm thuộc tính
          </Button>
        </div>

        {attributeFields.length === 0 && (
          <div className='text-center text-gray-500 py-4 italic'>
            Chưa có thuộc tính nào. Nhấn &quot;Thêm thuộc tính&quot; để tạo mới.
          </div>
        )}

        <div className='space-y-3'>
          {attributeFields.map((field, index) => (
            <div key={field.id} className='flex gap-2 items-end'>
              <div className='flex-1'>
                <FormField
                  name={`attribute_list.${index}.key`}
                  control={control}
                  label='Tên thuộc tính'
                  placeholder='VD: Liều phun'
                  className='mb-0'
                />
              </div>
              <div className='flex-1'>
                <FormField
                  name={`attribute_list.${index}.value`}
                  control={control}
                  label='Giá trị'
                  placeholder='VD: 100ml'
                  className='mb-0'
                />
              </div>
              <Button
                danger
                icon={<DeleteOutlined />}
                onClick={() => removeAttribute(index)}
                className='mb-2'
              />
            </div>
          ))}
        </div>
      </div>
    )
  }

  const onSubmit = async (values: ProductFormValues) => {
    console.log("🚀 ~ ProductForm ~ onSubmit called with values:", values)
    try {
      setLoading(true)

      // Chuyển đổi UploadFile[] về string và string[] cho API
      const convertedValues: ConvertedProductValues = {
        ...(values as unknown as ConvertedProductValues),
        description: description,
        thumb:
          values.thumb && values.thumb.length > 0
            ? typeof values.thumb[0] === "string"
              ? values.thumb[0]
              : values.thumb[0].url || ""
            : "",
        pictures: values.pictures
          ? values.pictures
              .map((file) => {
                if (typeof file === "string") {
                  return file
                } else {
                  return (file as UploadFile).url || ""
                }
              })
              .filter((url) => url)
          : [],
        // Thêm đơn vị tính vào attributes
        // Thêm đơn vị tính vào attributes và xử lý attribute_list
        attributes: {
          ...(
            (
              values as ProductFormValues & {
                attribute_list?: Array<{ key: string; value: string }>
              }
            ).attribute_list || []
          ).reduce(
            (
              acc: Record<string, string>,
              item: { key: string; value: string },
            ) => {
              if (item.key) {
                acc[item.key] = item.value
              }
              return acc
            },
            {},
          ),
          unit: values.unit_id?.toString() || "",
        },
        status: values.status,
        // Giữ nguyên giá trị price vì đã được xử lý trong FormField
        price: values.price,
        credit_price: values.credit_price || "", // Giá bán nợ
        tax_selling_price: values.tax_selling_price || "", // Giá bán khai thuế
        symbol_id: values.symbol_id,
        sub_types: values.sub_types || [],
        profit_margin_percent: values.profit_margin_percent || "", // Thêm trường mới
        average_cost_price: values.average_cost_price || "", // Thêm trường mới
        costing_method: values.costing_method || "fixed",
        cash_cost_price: values.cash_cost_price || "",
        credit_cost_price: values.credit_cost_price || "",
        average_vat_input_cost: values.average_vat_input_cost || "", // Giá nhập trung bình VAT
        has_input_invoice: values.has_input_invoice,
        exclude_from_reward: values.exclude_from_reward,
        is_sold_on_web: values.is_sold_on_web,
        show_price_on_web: values.show_price_on_web,
        web_name: values.web_name || "",
      }

      // Đảm bảo các trường bắt buộc có giá trị
      if (!convertedValues.name) convertedValues.name = ""
      if (!convertedValues.price) convertedValues.price = ""
      if (!convertedValues.type) convertedValues.type = 0
      if (!convertedValues.quantity) convertedValues.quantity = 0

      // 🛡️ BẢO VỆ DỮ LIỆU: Đảm bảo đơn vị cơ sở luôn có factor = 1 trước khi gửi lên server
      const sanitizedUnitConversions = (values.unit_conversions || []).map(
        (conv) => {
          if (
            conv.is_base_unit ||
            Number(conv.unit_id) === Number(values.unit_id)
          ) {
            return { ...conv, conversion_factor: 1, is_base_unit: true }
          }
          return conv
        },
      )

      // Tạo object với tên các trường theo yêu cầu của server
      // TODO: Cập nhật service API để tự động mapping tên các trường thay vì phải convert thủ công
      const serverData = {
        name: convertedValues.name,
        trade_name: convertedValues.trade_name,
        volume: convertedValues.volume,
        price: convertedValues.price,
        credit_price: convertedValues.credit_price, // Giá bán nợ
        tax_selling_price: convertedValues.tax_selling_price, // Giá bán khai thuế
        type: convertedValues.type,
        description: convertedValues.description,
        thumb: convertedValues.thumb,
        pictures: Array.isArray(convertedValues.pictures)
          ? convertedValues.pictures
          : [],
        attributes: convertedValues.attributes || {},
        discount: convertedValues.discount || "0",
        discounted_price: "0",
        profit_margin_percent: convertedValues.profit_margin_percent || "0",
        costing_method: convertedValues.costing_method || "fixed",
        cash_cost_price: convertedValues.cash_cost_price || "",
        credit_cost_price: convertedValues.credit_cost_price || "",
        suggested_price: "0",
        status: convertedValues.status,
        sub_product_type: Array.isArray(convertedValues.sub_types)
          ? convertedValues.sub_types
          : convertedValues.sub_types
            ? [convertedValues.sub_types]
            : [],
        unit_id: convertedValues.unit_id,
        symbol_id: convertedValues.symbol_id,
        ingredient: Array.isArray(convertedValues.ingredient)
          ? convertedValues.ingredient
          : convertedValues.ingredient
            ? (convertedValues.ingredient as string)
                .split(",")
                .map((item: string) => item.trim())
            : [],
        notes: notes || "", // Ghi chú (rich text HTML)
        exclude_from_reward: convertedValues.exclude_from_reward,
        is_sold_on_web: convertedValues.is_sold_on_web,
        show_price_on_web: convertedValues.show_price_on_web,
        web_name: convertedValues.web_name,
        mechanism: mechanism || "",
        unit_conversions: sanitizedUnitConversions,
        components: values.components || [],
      }

      const inventoryManagedData = {
        quantity: convertedValues.quantity,
        average_cost_price: convertedValues.average_cost_price || "0",
        average_vat_input_cost: convertedValues.average_vat_input_cost || "0",
        has_input_invoice: convertedValues.has_input_invoice,
      }

      // Log dữ liệu trước khi gửi để kiểm tra

      // Đảm bảo các trường mảng luôn là mảng ngay cả khi là null hoặc undefined
      if (!Array.isArray(serverData.pictures)) {
        serverData.pictures = []
      }

      if (!Array.isArray(serverData.sub_product_type)) {
        serverData.sub_product_type = []
      }

      if (isEdit && currentProductId) {
        // Thêm ID cho update request
        await updateProductMutation.mutateAsync({
          id: currentProductId,
          productData: {
            ...serverData,
            id: currentProductId,
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
          } as any,
        })
        setIsSubmitSuccess(true)
        message.success("Cập nhật sản phẩm thành công")
        navigate(`/products${location.search}`)
      } else {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        await createProductMutation.mutateAsync({
          ...serverData,
          ...inventoryManagedData,
        } as any)
        setIsSubmitSuccess(true)
        message.success("Thêm sản phẩm thành công!")
        reset()
        navigate(`/products${location.search}`)
      }
    } catch (error: any) {
      console.error("Error saving product:", error)

      // Xử lý lỗi chi tiết từ backend
      let errorMessage = "Có lỗi xảy ra khi lưu sản phẩm"

      // Kiểm tra lỗi từ response
      if (error?.response?.data?.message) {
        errorMessage = error.response.data.message
      } else if (error?.message) {
        errorMessage = error.message
      }

      message.error(errorMessage)
    } finally {
      setLoading(false)
    }
  }

  /**
   * Xử lý khi AI trích xuất được thông tin từ ảnh
   */
  const handleDataExtracted = (data: ExtractedProductData) => {
    // Tự động điền thông tin vào form
    if (data.name) {
      setValue("name", data.name)

      // Set trade_name: Nếu AI trả về trade_name thì dùng, không thì dùng name (loại bỏ dung tích)
      if (data.trade_name) {
        setValue("trade_name", data.trade_name)
      } else if (data.name) {
        // Nếu không có trade_name, dùng name nhưng loại bỏ phần dung tích (nếu có)
        const nameWithoutVolume = data.name
          .replace(/\s*\([^)]*\)\s*$/g, "")
          .trim()
        setValue("trade_name", nameWithoutVolume)
      }

      // Set volume nếu AI trả về
      if (data.volume) {
        setValue("volume", data.volume)
      }

      // Set notes nếu AI trả về (bao gồm tính toán liều lượng)
      if (data.notes) {
        const formattedNotes = data.notes.replace(/\n/g, "<br/>")
        setNotes(`<p>${formattedNotes}</p>`)
      }
    }

    if (data.active_ingredient) {
      setValue("ingredient", data.active_ingredient)
    }

    // Xử lý mô tả chi tiết từ AI
    if (data.details) {
      // Helper function để giữ xuống dòng
      const formatText = (text?: string) => {
        if (!text) return ""
        return text.replace(/\n/g, "<br/>")
      }

      let htmlDescription = ""

      if (data.details.usage) {
        htmlDescription += `<p><strong>Công dụng: 🛡️</strong><br/>${formatText(data.details.usage)}</p>`
      }

      if (data.details.application_time) {
        htmlDescription += `<p><strong>Thời điểm sử dụng: ⏰</strong><br/>${formatText(data.details.application_time)}</p>`
      }

      if (data.details.dosage) {
        htmlDescription += `<p><strong>Liều lượng / Hướng dẫn sử dụng: 🧪</strong><br/>${formatText(data.details.dosage)}</p>`
      }

      if (data.details.preharvest_interval) {
        htmlDescription += `<p><strong>Thời gian cách ly: 🗓️</strong><br/>${formatText(data.details.preharvest_interval)}</p>`
      }

      if (data.details.notes) {
        htmlDescription += `<p><strong>Lưu ý / Cảnh báo: ⚠️</strong><br/>${formatText(data.details.notes)}</p>`
      }

      // Nếu có dữ liệu chi tiết thì dùng, không thì fallback về description thường
      if (htmlDescription) {
        setDescription(htmlDescription)
      } else if (data.description || data.usage) {
        setDescription(data.description || data.usage || "")
      }
    } else if (data.description || data.usage) {
      const desc = data.description || data.usage || ""
      setDescription(desc)
    }

    message.success(
      "Đã điền thông tin tự động. Vui lòng kiểm tra và chỉnh sửa nếu cần.",
    )
  }

  /**
   * Sử dụng AI để tạo Tên Web theo cấu trúc chuẩn
   */
  const handleGenerateWebName = async () => {
    try {
      setGeneratingWebName(true)
      const currentValues = getValues()
      const typeId = currentValues.type
      const typeOptions =
        productTypes && (productTypes as any).data
          ? (productTypes as any).data.items
          : []
      const typeName =
        typeOptions?.find((t: any) => t.id === typeId)?.name || ""

      const result = await imageAnalyzerService.generateWebName({
        type: typeName,
        name: currentValues.name, // Dùng tên sản phẩm thay vì tên thương mại
        volume: currentValues.volume,
        description: description, // nội dung rich text
      })

      setValue("web_name", result, { shouldDirty: true })
      message.success("Đã tạo tên Web bằng AI!")
    } catch (error) {
      console.error("AI Generate Web Name error:", error)
      message.error("Lỗi khi tạo tên Web bằng AI")
    } finally {
      setGeneratingWebName(false)
    }
  }

  return (
    <div className=''>
      {/* Header cho Form */}
      <div className='flex items-center mb-6'>
        <Button
          type='text'
          icon={<ArrowLeftOutlined />}
          onClick={() =>
            confirmExit(() => navigate(`/products${location.search}`))
          }
          className='mr-4'
        />
        <Title level={3} className='mb-0'>
          {isEdit ? "Chỉnh sửa sản phẩm" : "Thêm Sản phẩm mới"}
        </Title>
      </div>

      <Card className='mb-4'>
        <div className='grid grid-cols-1 lg:grid-cols-3 gap-2 md:gap-6'>
          {/* Form sản phẩm - 2 cột */}
          <div className='lg:col-span-2'>
            <div className='bg-white rounded-lg shadow-sm h-full overflow-hidden'>
              <Spin spinning={loading || productLoading || initialLoading}>
                <FormProvider
                  {...({
                    control,
                    handleSubmit,
                    watch,
                    reset,
                    setValue,
                    getValues,
                    formState: { isDirty },
                  } as any)}
                >
                  <form
                    onSubmit={handleSubmit(onSubmit, (errors) =>
                      console.error("❌ Form Validation Errors:", errors),
                    )}
                    className='product-form'
                  >
                    {/* Component trích xuất thông tin từ hình ảnh - Hỗ trợ cả tạo mới và chỉnh sửa */}
                    <div className='px-3 md:px-6 pt-3 md:pt-6'>
                      <ImageAnalyzer
                        onDataExtracted={handleDataExtracted}
                        loading={loading || initialLoading}
                      />
                    </div>

                    {/* AI Image Studio Trigger */}
                    <div className='px-3 md:px-6 mb-4'>
                      <Button
                        icon={<Sparkles className='w-4 h-4' />}
                        onClick={() => setStudioVisible(true)}
                        style={{
                          background:
                            "linear-gradient(to right, #3b82f6, #4f46e5)",
                          color: "white",
                          border: "none",
                          height: "auto",
                          padding: "10px 24px",
                          borderRadius: "8px",
                          display: "flex",
                          alignItems: "center",
                          fontWeight: 600,
                          boxShadow: "0 4px 12px rgba(79, 70, 229, 0.3)",
                          width: "100%", // Chiếm full width
                          whiteSpace: "normal", // Cho phép xuống dòng
                          textAlign: "center", // Căn giữa text
                          justifyContent: "center", // Căn giữa nội dung
                        }}
                        className='hover:opacity-90 transition-opacity'
                      >
                        Tạo ảnh sản phẩm chuyên nghiệp
                      </Button>

                      <ImageStudio
                        visible={studioVisible}
                        showSaveProductButton={true}
                        onCancel={() => setStudioVisible(false)}
                        onSave={async (file) => {
                          try {
                            message.loading({
                              content: "Đang tải ảnh lên hệ thống...",
                              key: "upload-ai",
                            })
                            const result = await uploadMutation.mutateAsync({
                              file,
                              type: UPLOAD_TYPES.COMMON as UploadType,
                            })

                            // 1. Cập nhật trường thumb (Ảnh đại diện)
                            setValue("thumb", [
                              {
                                uid: result.id,
                                name: result.name || "product-ai.png",
                                status: "done",
                                url: result.url,
                              },
                            ])

                            // 2. Thêm vào trường pictures (Hình ảnh chi tiết)
                            const currentPictures = getValues("pictures") || []
                            setValue("pictures", [
                              ...currentPictures,
                              {
                                uid: result.id,
                                name: result.name || "product-ai.png",
                                status: "done",
                                url: result.url,
                              },
                            ])

                            message.success({
                              content:
                                "Đã cập nhật ảnh đại diện và thêm vào bộ sưu tập!",
                              key: "upload-ai",
                            })
                          } catch (error) {
                            console.error("Upload Error:", error)
                            message.error({
                              content: "Lỗi khi tải ảnh lên hệ thống",
                              key: "upload-ai",
                            })
                          }
                        }}
                      />
                    </div>

                    <div className='grid grid-cols-1 md:grid-cols-2 gap-x-2 gap-y-0 md:gap-x-4 md:gap-y-0 px-3 md:px-6 pb-3 md:pb-6'>
                      <div className='w-full md:col-span-2'>
                        <FormField
                          name='web_name'
                          control={control}
                          label='Tên hiển thị Web (SEO)'
                          type='textarea'
                          autoSize={{ minRows: 3, maxRows: 6 }}
                          addonAfter={
                            <Button
                              type='primary'
                              size='middle'
                              icon={<Sparkles size={16} />}
                              onClick={handleGenerateWebName}
                              loading={generatingWebName}
                              className='flex items-center gap-1 px-4 h-full font-medium'
                              style={{ height: "100%", minHeight: "52px" }}
                            >
                              AI
                            </Button>
                          }
                          placeholder='VD: Thuốc trừ sâu SÂU RẦY 999 260EW (Chai 450ml) - Đặc trị Sâu, rầy, rệp'
                          className='w-full'
                          autoComplete='off'
                        />
                      </div>

                      <div className='w-full md:col-span-2'>
                        <FormField
                          name='name'
                          control={control}
                          label='Tên sản phẩm'
                          placeholder='Nhập tên sản phẩm'
                          required
                          rules={{ required: "Vui lòng nhập tên sản phẩm" }}
                          className='w-full'
                          autoComplete='off'
                        />

                        {/* Hiển thị trạng thái kiểm tra */}
                        {isCheckingDuplicate && (
                          <Alert
                            message='Đang kiểm tra trùng lặp...'
                            type='info'
                            showIcon
                            className='mt-2'
                            icon={<Spin size='small' />}
                          />
                        )}

                        {/* Hiển thị cảnh báo nếu trùng hiệu thuốc / tên thương mại */}
                        {!isCheckingDuplicate &&
                          duplicateProducts.length > 0 && (
                            <Alert
                              message={
                                <div>
                                  <div className='font-semibold mb-2'>
                                    ⚠️ Phát hiện {duplicateProducts.length} sản
                                    phẩm có hiệu thuốc / tên thương mại tương tự:
                                  </div>
                                  {/* Danh sách sản phẩm với scroll nếu quá nhiều */}
                                  <div
                                    className='overflow-y-auto'
                                    style={{ maxHeight: "200px" }}
                                  >
                                    <ul className='list-disc pl-5 mb-0'>
                                      {duplicateProducts
                                        .slice(0, 5)
                                        .map((product) => (
                                          <li key={product.id} className='mb-1'>
                                            <strong>{product.name}</strong>
                                            {product.price && (
                                              <span className='text-gray-600 ml-2'>
                                                - Giá:{" "}
                                                {Number(
                                                  product.price,
                                                ).toLocaleString("vi-VN")}
                                                đ
                                              </span>
                                            )}
                                            {product.code && (
                                              <span className='text-gray-500 ml-2 text-sm'>
                                                (Mã: {product.code})
                                              </span>
                                            )}
                                          </li>
                                        ))}
                                    </ul>
                                    {/* Hiển thị thông báo nếu có nhiều hơn 5 sản phẩm */}
                                    {duplicateProducts.length > 5 && (
                                      <div className='mt-2 text-sm text-gray-500 italic'>
                                        ... và {duplicateProducts.length - 5}{" "}
                                        sản phẩm khác
                                      </div>
                                    )}
                                  </div>
                                </div>
                              }
                              type='warning'
                              className='mt-2'
                            />
                          )}
                      </div>

                      {/* Hiệu thuốc / Tên thương mại */}
                      <div className='w-full md:col-span-2'>
                        <FormField
                          name='trade_name'
                          control={control}
                          label='Hiệu thuốc / Tên thương mại'
                          placeholder='Nhập hiệu thuốc (nếu không có sẽ dùng tên sản phẩm)'
                          required
                          rules={{ required: "Vui lòng nhập hiệu thuốc" }}
                          className='w-full'
                          autoComplete='off'
                        />
                      </div>

                      {/* Dung tích / Khối lượng - nằm cạnh Loại sản phẩm */}
                      <div className='w-full'>
                        <FormField
                          name='volume'
                          control={control}
                          label='Dung tích / Khối lượng'
                          placeholder='VD: 450ml, 1 lít, 500g'
                          className='w-full'
                          autoComplete='off'
                        />
                      </div>

                      <div className='w-full'>
                        <FormComboBox
                          name='type'
                          control={control}
                          label='Loại sản phẩm'
                          placeholder='Chọn loại sản phẩm'
                          required
                          rules={{ required: "Vui lòng chọn loại sản phẩm" }}
                          data={productTypeOptions}
                          isLoading={productTypesQuery.isLoading}
                          isFetchingNextPage={productTypesQuery.isFetchingNextPage}
                          hasNextPage={productTypesQuery.hasNextPage}
                          fetchNextPage={() => void productTypesQuery.fetchNextPage()}
                          className='w-full'
                        />
                      </div>

                      {/* Đơn vị tính - nằm dưới Loại sản phẩm cùng cột phải */}
                      <div className='w-full'>
                        <FormComboBox
                          name='unit_id'
                          control={control}
                          label='Đơn vị tính'
                          placeholder='Chọn đơn vị tính'
                          options={
                            units?.data?.items?.map((unit: any) => ({
                              label: unit.name,
                              value: unit.id,
                            })) || []
                          }
                          className='w-full'
                          required
                          rules={{ required: "Vui lòng chọn đơn vị tính" }}
                        />
                      </div>

                      <div className='col-span-1'>
                        <FormFieldNumber
                          name='price'
                          control={control}
                          label={
                            <div className='flex justify-between items-center w-full'>
                              <span>{`Giá bán tiền mặt (VNĐ${mainUnitName ? "/" + mainUnitName : ""})`}</span>
                              {renderConversionHint(watchedPrice)}
                            </div>
                          }
                          placeholder='150.000'
                          className='w-full'
                          fixedDecimalScale={false}
                          outputType='string'
                          // Trường price theo schema là string nên component sẽ tự động trả về string
                        />
                      </div>

                      <div className='col-span-1'>
                        <FormFieldNumber
                          name='credit_price'
                          control={control}
                          label={
                            <div className='flex justify-between items-center w-full'>
                              <span>{`Giá bán nợ (VNĐ${mainUnitName ? "/" + mainUnitName : ""})`}</span>
                              {renderConversionHint(watchedCreditPrice)}
                            </div>
                          }
                          placeholder='160.000'
                          className='w-full'
                          fixedDecimalScale={false}
                          outputType='string'
                        />
                      </div>

                      <div className='col-span-1'>
                        <FormFieldNumber
                          name='tax_selling_price'
                          control={control}
                          label={
                            <div className='flex justify-between items-center w-full'>
                              <span>{`GBKT (VNĐ${mainUnitName ? "/" + mainUnitName : ""})`}</span>
                              {renderConversionHint(watchedTaxPrice)}
                            </div>
                          }
                          placeholder='140.000'
                          className='w-full'
                          fixedDecimalScale={false}
                          outputType='string'
                        />
                      </div>

                      <div className='md:col-span-2 mt-2'>
                        <ProductUnitConversionTable control={control} />
                      </div>

                      <div className='w-full'>
                        <FormFieldNumber
                          name='quantity'
                          control={control}
                          label={
                            <div className='flex justify-between items-center w-full'>
                              <span>
                                Số lượng{" "}
                                <Typography.Text
                                  type='secondary'
                                  style={{
                                    fontSize: "11px",
                                    fontWeight: "normal",
                                  }}
                                >
                                  (Khóa: Dùng phiếu nhập hàng)
                                </Typography.Text>
                              </span>
                              {renderConversionHint(watchedQty, false)}
                            </div>
                          }
                          placeholder='Số lượng sẽ tự tăng khi nhập hàng'
                          className='w-full'
                          disabled={true}
                          {...(isEdit && {
                            addonAfter: (
                              <div
                                className='cursor-pointer px-2 hover:text-blue-500 transition-colors'
                                onClick={() => setAdjustModalVisible(true)}
                                title='Điều chỉnh tồn kho'
                              >
                                ✏️
                              </div>
                            ),
                          })}
                        />
                      </div>

                      {/* Thêm trường profit_margin_percent */}
                      <div className='w-full'>
                        <FormFieldNumber
                          name='profit_margin_percent'
                          control={control}
                          label='Phần trăm lợi nhuận mong muốn (%)'
                          placeholder='Nhập phần trăm lợi nhuận mong muốn'
                          className='w-full'
                          outputType='string'
                        />
                      </div>

                      {/* Thêm trường average_cost_price */}
                      <div className='w-full'>
                        <FormFieldNumber
                          name='average_cost_price'
                          control={control}
                          label={
                            <div className='flex min-h-0 justify-between items-end w-full md:min-h-[72px]'>
                              <span>
                                Giá nhập trung bình tham khảo (VNĐ){" "}
                                <Typography.Text
                                  type='secondary'
                                  style={{
                                    fontSize: "11px",
                                    fontWeight: "normal",
                                  }}
                                >
                                  (Khóa: Tự tính từ phiếu nhập và trả nhập)
                                </Typography.Text>
                              </span>
                              {renderConversionHint(watchedAvgCost)}
                            </div>
                          }
                          placeholder='Tự tính từ phiếu nhập và trả nhập'
                          className='w-full'
                          outputType='string'
                          disabled={isEdit}
                        />
                      </div>

                      <div className='w-full'>
                        <FormComboBox
                          name='costing_method'
                          control={control}
                          label={
                            <div className='flex min-h-0 items-end md:min-h-[72px]'>
                              Cách chốt giá vốn khi bán
                            </div>
                          }
                          placeholder='Chọn cách tính giá vốn'
                          options={[
                            {
                              label: 'Theo giá vốn từng lô (FIFO)',
                              value: watchedCostingMethod === 'by_batch' ? 'by_batch' : 'fixed',
                            },
                            {
                              label: 'Theo loại giá bán (lúa giống)',
                              value: 'by_price_type',
                            },
                          ]}
                          className='w-full'
                        />
                      </div>

                      {watchedCostingMethod === 'by_price_type' && (
                        <>
                          <div className='w-full'>
                            <FormFieldNumber
                              name='cash_cost_price'
                              control={control}
                              label={
                                <div className='flex justify-between items-center w-full'>
                                  <span>{`Giá vốn tiền mặt (VNĐ${mainUnitName ? "/" + mainUnitName : ""})`}</span>
                                  {renderConversionHint(watchedCashCost)}
                                </div>
                              }
                              placeholder='VD: 13.000'
                              className='w-full'
                              outputType='string'
                            />
                          </div>

                          <div className='w-full'>
                            <FormFieldNumber
                              name='credit_cost_price'
                              control={control}
                              label={
                                <div className='flex justify-between items-center w-full'>
                                  <span>{`Giá vốn bán nợ (VNĐ${mainUnitName ? "/" + mainUnitName : ""})`}</span>
                                  {renderConversionHint(watchedCreditCostPrice)}
                                </div>
                              }
                              placeholder='VD: 13.500'
                              className='w-full'
                              outputType='string'
                            />
                          </div>
                        </>
                      )}

                      <div className='w-full'>
                        <FormFieldNumber
                          name='average_vat_input_cost'
                          control={control}
                          label={
                            <span>
                              Giá nhập TB VAT (VNĐ)
                              {renderConversionHint(watchedAvgVatInput)}
                            </span>
                          }
                          placeholder='Tự động tính từ phiếu nhập đã duyệt'
                          className='w-full'
                          outputType='string'
                          disabled
                        />
                      </div>

                      {/* Thêm trường symbol */}
                      <div className='w-full'>
                        <FormComboBox
                          name='symbol_id'
                          control={control}
                          label='Ký hiệu'
                          placeholder='Chọn ký hiệu'
                          data={
                            symbols?.data?.items?.map((symbol: Symbol) => ({
                              label: `${symbol.name}`,
                              value: symbol.id,
                            })) || []
                          }
                          isLoading={symbolsQuery.isLoading}
                          isFetchingNextPage={symbolsQuery.isFetchingNextPage}
                          hasNextPage={symbolsQuery.hasNextPage}
                          fetchNextPage={() => void symbolsQuery.fetchNextPage()}
                          className='w-full'
                        />
                      </div>

                      <div className='w-full'>
                        <FormComboBox
                          name='sub_types'
                          control={control}
                          label='Loại phụ sản phẩm'
                          placeholder='Chọn loại phụ sản phẩm'
                          mode='multiple'
                          data={
                            productSubtypes?.data?.items?.map(
                              (subtype: ProductSubtype) => ({
                                label: (subtype.subtypeName ||
                                  subtype.name ||
                                  "") as string,
                                value: subtype.id,
                              }),
                            ) || []
                          }
                          isLoading={productSubtypesQuery.isLoading}
                          isFetchingNextPage={productSubtypesQuery.isFetchingNextPage}
                          hasNextPage={productSubtypesQuery.hasNextPage}
                          fetchNextPage={() => void productSubtypesQuery.fetchNextPage()}
                          className='w-full'
                        />
                      </div>

                      <div className='w-full'>
                        <FormFieldNumber
                          name='discount'
                          control={control}
                          label='Giảm giá (%)'
                          placeholder='Nhập giảm giá'
                          className='w-full'
                          outputType='string'
                          min={0}
                          max={100}
                        />
                      </div>

                      <div className='w-full'>
                        <FormComboBox
                          name='status'
                          control={control}
                          label={
                            <div className='flex min-h-0 items-end md:min-h-[52px]'>
                              Trạng thái
                            </div>
                          }
                          placeholder='Chọn trạng thái'
                          options={BASE_STATUS.map((status) => ({
                            label: status.label,
                            value: status.value,
                          }))}
                          className='w-full'
                        />
                      </div>

                      <div className='w-full'>
                        <FormFieldNumber
                          name='taxable_quantity_stock'
                          control={control}
                          label={
                            <div className='flex min-h-0 justify-between items-end w-full md:min-h-[52px]'>
                              <span>
                                SL tồn khai thuế{" "}
                                <Typography.Text
                                  type='secondary'
                                  style={{
                                    fontSize: "11px",
                                    fontWeight: "normal",
                                  }}
                                >
                                  (Khóa: Dùng phiếu nhập hàng)
                                </Typography.Text>
                              </span>
                              {renderConversionHint(watchedTaxQty, false)}
                            </div>
                          }
                          placeholder='Số lượng thuế sẽ tự tăng khi nhập hàng'
                          className='w-full'
                          disabled={true}
                        />
                      </div>

                      <div className='w-full md:col-span-2'>
                        <Controller
                          name='exclude_from_reward'
                          control={control}
                          render={({ field }) => (
                            <Checkbox
                              checked={field.value}
                              onChange={(event) => field.onChange(event.target.checked)}
                              onBlur={field.onBlur}
                            >
                              Không tính quà tích lũy
                            </Checkbox>
                          )}
                        />
                        <Typography.Paragraph type='secondary' className='!mb-0 !mt-1'>
                          Tiền bán sản phẩm này không được cộng vào tích lũy quà
                          của khách khi thanh toán hóa đơn hoặc công nợ.
                        </Typography.Paragraph>
                        {isEdit && canSyncRewardPolicy && (
                          <div className='mt-3'>
                            <Button
                              size='small'
                              disabled={!productItemData || hasUnsavedRewardPolicyChange}
                              onClick={() => {
                                setRewardSyncPreview(null)
                                setRewardSyncReason("")
                                setRewardSyncSeasonId(undefined)
                                setRewardSyncDateRange(null)
                                setRewardSyncModalVisible(true)
                              }}
                            >
                              Đồng bộ chính sách này cho hóa đơn đã bán
                            </Button>
                            {hasUnsavedRewardPolicyChange && (
                              <Typography.Text type='secondary' className='ml-2 text-xs'>
                                Lưu cờ tích lũy trước khi đồng bộ hóa đơn cũ.
                              </Typography.Text>
                            )}
                          </div>
                        )}
                      </div>

                      {/* Bán trên Web và Hiển thị giá trên Web - nằm cạnh nhau (2 cột) */}
                      <div className='w-full'>
                        <FormComboBox
                          name='is_sold_on_web'
                          control={control}
                          label='Bán trên Web'
                          placeholder='Chọn'
                          options={[
                            { label: "Có", value: true },
                            { label: "Không", value: false },
                          ]}
                          className='w-full'
                        />
                      </div>

                      <div className='w-full'>
                        <FormComboBox
                          name='show_price_on_web'
                          control={control}
                          label='Hiển thị giá trên Web'
                          placeholder='Chọn'
                          options={[
                            { label: "Hiện giá", value: true },
                            { label: "Giá liên hệ", value: false },
                          ]}
                          className='w-full'
                        />
                      </div>

                      {/* Thành phần nguyên liệu - ở cuối, textarea chiếm full 2 cột */}
                      <div className='w-full md:col-span-2'>
                        <FormField
                          name='ingredient'
                          control={control}
                          label='Thành phần nguyên liệu'
                          placeholder='Nhập các thành phần, ngăn cách bằng dấu phẩy'
                          className='w-full'
                          required
                          type='textarea'
                          autoSize={{ minRows: 4, maxRows: 10 }}
                          rules={{
                            required: "Vui lòng nhập thành phần nguyên liệu",
                          }}
                        />
                      </div>
                    </div>

                    <div className='px-3 md:px-6 pb-3 md:pb-6'>
                      {/* Ghi chú - Đặt trước Mô tả */}
                      <Form.Item
                        label='Ghi chú'
                        className='w-full mb-4'
                        layout='vertical'
                      >
                        <div className='w-full'>
                          <TiptapEditor
                            content={notes}
                            onChange={(content) => {
                              setNotes(content)
                            }}
                          />
                        </div>
                      </Form.Item>

                      <Form.Item
                        label='Mô tả sản phẩm'
                        className='w-full'
                        layout='vertical'
                      >
                        <div className='w-full'>
                          <TiptapEditor
                            content={description}
                            onChange={(content) => {
                              setDescription(content)
                            }}
                          />
                        </div>
                      </Form.Item>

                      {/* Thêm trường mechanism - Cơ chế tác động (Rich Text) */}
                      <Form.Item
                        label='Cơ chế tác động'
                        className='w-full mb-4'
                        layout='vertical'
                      >
                        <div className='w-full'>
                          <TiptapEditor
                            content={mechanism}
                            onChange={(content) => {
                              setMechanism(content)
                            }}
                          />
                        </div>
                      </Form.Item>

                      <div className='w-full'>
                        <FormImageUpload
                          name='pictures'
                          control={control}
                          label='Hình ảnh chi tiết'
                          maxCount={5}
                          multiple={true}
                          uploadType={UPLOAD_TYPES.PRODUCT}
                          className='w-full'
                        />
                      </div>

                      <div className='w-full'>
                        <ProductBOMTable control={control} />
                      </div>

                      {renderProductAttributes()}

                      <div style={{ textAlign: "right", marginTop: "24px" }}>
                        <Button
                          style={{ marginRight: "8px" }}
                          onClick={() =>
                            confirmExit(() =>
                              navigate(`/products${location.search}`),
                            )
                          }
                        >
                          Hủy
                        </Button>
                        <Button
                          type='primary'
                          htmlType='submit'
                          loading={loading}
                          icon={<SaveOutlined />}
                        >
                          {isEdit ? "Cập nhật" : "Thêm mới"}
                        </Button>
                      </div>
                    </div>
                  </form>
                </FormProvider>
              </Spin>
            </div>
          </div>

          {/* AI So sánh sản phẩm - 1 cột */}
          <div className='lg:col-span-1'>
            <div className='sticky top-4'>
              <ProductComparisonPanel
                currentProduct={{
                  name: watch("name") || "",
                  product_type: productTypes?.data?.items?.find(
                    (t: ProductType) => t.id === watch("type"),
                  )?.name,
                  active_ingredient: watch("ingredient") || "",
                  price: watch("price")
                    ? parseFloat(watch("price"))
                    : undefined,
                  unit: units?.data?.items?.find(
                    (u: any) => u.id === watch("unit_id"),
                  )?.name,
                  description: description,
                }}
                availableProducts={
                  allProducts?.data?.items?.map((p) => ({
                    id: p.id,
                    name: p.name,
                    product_type: productTypes?.data?.items?.find(
                      (t: ProductType) => t.id === p.type,
                    )?.name,
                    active_ingredient: Array.isArray(p.ingredient)
                      ? p.ingredient.join(", ")
                      : p.ingredient,
                    concentration: p.attributes?.concentration as
                      | string
                      | undefined,
                    unit: units?.data?.items?.find(
                      (u: any) => u.id === p.unit_id,
                    )?.name,
                    price: parseFloat(p.price || "0"),
                    manufacturer: p.attributes?.manufacturer as
                      | string
                      | undefined,
                    description: p.description,
                    usage: p.attributes?.usage as string | undefined,
                  })) || []
                }
              />
            </div>
          </div>
        </div>
      </Card>

      <Modal
        title='Đồng bộ chính sách tích lũy cho hóa đơn đã bán'
        open={rewardSyncModalVisible}
        width={1000}
        onCancel={() => setRewardSyncModalVisible(false)}
        footer={[
          <Button key='close' onClick={() => setRewardSyncModalVisible(false)}>
            Đóng
          </Button>,
          <Button
            key='preview'
            loading={previewRewardSyncMutation.isPending}
            onClick={handlePreviewRewardSync}
          >
            Xem trước
          </Button>,
          <Button
            key='apply'
            type='primary'
            danger
            loading={applyRewardSyncMutation.isPending}
            disabled={
              !rewardSyncPreview ||
              rewardSyncPreview.blockers.length > 0 ||
              rewardSyncReason.trim().length < 5
            }
            onClick={handleApplyRewardSync}
          >
            Áp dụng đồng bộ
          </Button>,
        ]}
      >
        <Alert
          className='mb-4'
          type='info'
          showIcon
          message={
            <span>
              Chính sách đích: <Tag color={savedExcludeFromReward ? 'red' : 'green'}>
                {savedExcludeFromReward ? 'Không tính tích lũy' : 'Có tính tích lũy'}
              </Tag>
            </span>
          }
          description='Chọn mùa vụ hoặc khoảng ngày để xem trước. Hệ thống sẽ chặn áp dụng nếu phát hiện quà đã tặng, lịch sử xóa tích lũy hoặc dữ liệu cần đối soát.'
        />
        <Space wrap className='mb-4'>
          <Select
            allowClear
            placeholder='Chọn mùa vụ'
            style={{ minWidth: 250 }}
            value={rewardSyncSeasonId}
            onChange={(value) => {
              setRewardSyncSeasonId(value)
              setRewardSyncDateRange(null)
              setRewardSyncPreview(null)
            }}
            options={(rewardSyncSeasonsQuery.data?.data.items ?? []).map((season) => ({
              value: season.id,
              label: season.name,
            }))}
          />
          <DatePicker
            allowClear
            placeholder='Từ ngày'
            value={rewardSyncDateRange?.[0] ?? null}
            disabledDate={(date) =>
              Boolean(rewardSyncDateRange?.[1] && date.isAfter(rewardSyncDateRange[1], 'day'))
            }
            onChange={(date) => {
              setRewardSyncSeasonId(undefined)
              setRewardSyncPreview(null)
              setRewardSyncDateRange((current) => {
                const next: [Dayjs | null, Dayjs | null] = current
                  ? [...current]
                  : [null, null]
                next[0] = date
                return next[0] || next[1] ? next : null
              })
            }}
          />
          <DatePicker
            allowClear
            placeholder='Đến ngày'
            value={rewardSyncDateRange?.[1] ?? null}
            disabledDate={(date) =>
              Boolean(rewardSyncDateRange?.[0] && date.isBefore(rewardSyncDateRange[0], 'day'))
            }
            onChange={(date) => {
              setRewardSyncSeasonId(undefined)
              setRewardSyncPreview(null)
              setRewardSyncDateRange((current) => {
                const next: [Dayjs | null, Dayjs | null] = current
                  ? [...current]
                  : [null, null]
                next[1] = date
                return next[0] || next[1] ? next : null
              })
            }}
          />
        </Space>

        {rewardSyncPreview && (
          <>
            {rewardSyncPreview.blockers.length > 0 && (
              <Alert
                className='mb-4'
                type='error'
                showIcon
                message='Cần đối soát trước khi áp dụng'
                description={
                  <ul className='mb-0 list-disc pl-5'>
                    {rewardSyncPreview.blockers.map((blocker, index) => (
                      <li key={`${blocker.code}-${blocker.invoice_id ?? blocker.customer_id}-${index}`}>
                        {blocker.message}
                      </li>
                    ))}
                  </ul>
                }
              />
            )}
            <Typography.Text strong>
              {rewardSyncPreview.invoice_count} hóa đơn trong phạm vi · {rewardSyncPreview.rows.length} dòng được đối soát
            </Typography.Text>
            <Table
              className='mt-2'
              rowKey='invoice_id'
              size='small'
              scroll={{ x: 850 }}
              pagination={{ pageSize: 5 }}
              dataSource={rewardSyncPreview.rows}
              columns={rewardSyncInvoiceColumns}
            />
            <Table
              className='mt-4'
              rowKey='customer_id'
              size='small'
              pagination={false}
              dataSource={rewardSyncPreview.customers}
              columns={[
                { title: 'Khách hàng', dataIndex: 'customer_name', key: 'customer_name' },
                { title: 'Delta', dataIndex: 'delta', key: 'delta', render: (value: number) => `${Number(value).toLocaleString('vi-VN')} đ` },
                { title: 'Tích lũy trước', dataIndex: 'pending_before', key: 'pending_before', render: (value: number) => `${Number(value).toLocaleString('vi-VN')} đ` },
                { title: 'Tích lũy sau', dataIndex: 'pending_after', key: 'pending_after', render: (value: number) => `${Number(value).toLocaleString('vi-VN')} đ` },
              ]}
            />
            <Input.TextArea
              className='mt-4'
              rows={2}
              maxLength={500}
              showCount
              placeholder='Lý do điều chỉnh (bắt buộc, tối thiểu 5 ký tự)'
              value={rewardSyncReason}
              onChange={(event) => setRewardSyncReason(event.target.value)}
            />
          </>
        )}
      </Modal>

      {/* Modal điều chỉnh tồn kho */}
      {isEdit && productItemData && (
        <AdjustStockModal
          visible={adjustModalVisible}
          onClose={() => setAdjustModalVisible(false)}
          product={{
            id: currentProductId,
            name: watchedName || (productItemData as any)?.name,
            trade_name:
              watchedTradeName || (productItemData as any)?.trade_name,
            currentQuantity: watchedQuantity,
          }}
        />
      )}
    </div>
  )
}

export default ProductForm
