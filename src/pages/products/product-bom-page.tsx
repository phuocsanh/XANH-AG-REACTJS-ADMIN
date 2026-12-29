import { useContext, useEffect, useMemo, useState } from "react"
import {
  Button,
  Card,
  Empty,
  Input,
  Spin,
  Table,
  Tabs,
  Typography,
  message,
} from "antd"
import type { TableProps } from "antd"
import { ArrowLeftOutlined, SaveOutlined } from "@ant-design/icons"
import { useNavigate } from "react-router-dom"
import { useForm, useWatch } from "react-hook-form"
import { MyContext } from "@/App"
import { FormComboBox } from "@/components/form"
import ProductBOMTable from "./components/ProductBOMTable"
import type { Product, ProductComponent } from "@/models/product.model"
import {
  useProductQuery,
  useProductSearch,
  useUpdateProductMutation,
} from "@/queries/product"

const { Title, Text } = Typography

interface ProductBOMFormValues {
  productId?: number
  components: ProductComponent[]
}

/** Trang khai báo và tra cứu công thức nguyên liệu của sản phẩm phối trộn. */
export default function ProductBOMPage() {
  const context = useContext(MyContext)
  const navigate = useNavigate()
  const [searchTerm, setSearchTerm] = useState("")
  const [bomSearchTerm, setBomSearchTerm] = useState("")
  const [activeTab, setActiveTab] = useState("list")
  const { control, reset, handleSubmit } = useForm<ProductBOMFormValues>({
    defaultValues: { components: [] },
  })
  const productId = useWatch({ control, name: "productId" })
  const productsQuery = useProductSearch(searchTerm, 20)
  const productsWithBomQuery = useProductSearch(
    bomSearchTerm,
    20,
    activeTab === "list",
    { has_bom: true },
  )
  const selectedProductQuery = useProductQuery(Number(productId))
  const updateProduct = useUpdateProductMutation()

  useEffect(() => {
    context.setIsHeaderFooterShow(false)
  }, [context])

  useEffect(() => {
    const product = selectedProductQuery.data
    if (!product || Number(product.id) !== Number(productId)) return

    reset({
      productId: product.id,
      components: (product.components || []).map((component) => ({
        ...component,
        quantity: Number(component.quantity) || 0,
      })),
    })
  }, [productId, reset, selectedProductQuery.data])

  const productOptions = useMemo(
    () => {
      const options = productsQuery.data?.pages.flatMap((page) =>
        page.data.map((product) => ({
          value: Number(product.id),
          label: product.label || product.name,
        })),
      ) || []
      const selectedProduct = selectedProductQuery.data

      if (!selectedProduct) return options

      const selectedProductLabel =
        selectedProduct.trade_name &&
        selectedProduct.trade_name !== selectedProduct.name
          ? `${selectedProduct.trade_name} (${selectedProduct.name})`
          : selectedProduct.trade_name || selectedProduct.name

      return [
        {
          value: Number(selectedProduct.id),
          label: selectedProductLabel,
        },
        ...options.filter(
          (option) => Number(option.value) !== Number(selectedProduct.id),
        ),
      ]
    },
    [productsQuery.data, selectedProductQuery.data],
  )

  const onSubmit = async (values: ProductBOMFormValues) => {
    if (!values.productId) {
      message.error("Vui lòng chọn sản phẩm thành phẩm")
      return
    }

    try {
      await updateProduct.mutateAsync({
        id: values.productId,
        productData: {
          id: values.productId,
          components: values.components.map((component) => ({
            id: component.id,
            componentProductId: Number(component.componentProductId),
            quantity: Number(component.quantity),
            unitId: component.unitId,
          })),
        },
      })
      message.success("Đã lưu công thức phối trộn")
    } catch {
      // Mutation đã hiển thị lỗi API qua hook dùng chung.
    }
  }

  const productsWithBom = useMemo(
    () =>
      productsWithBomQuery.data?.pages.flatMap((page) => page.data) || [],
    [productsWithBomQuery.data],
  )

  const openProductBom = (id: number) => {
    reset({ productId: id, components: [] })
    setActiveTab("edit")
  }

  const productColumns: TableProps<Product>["columns"] = [
    {
      title: "Tên sản phẩm",
      key: "name",
      render: (_, product) =>
        product.trade_name && product.trade_name !== product.name
          ? `${product.trade_name} (${product.name})`
          : product.trade_name || product.name,
    },
    { title: "Mã sản phẩm", dataIndex: "code", key: "code" },
    {
      title: "Thao tác",
      key: "action",
      width: 140,
      render: (_, product) => (
        <Button type='link' onClick={() => openProductBom(Number(product.id))}>
          Xem / sửa
        </Button>
      ),
    },
  ]

  return (
    <div className='p-4'>
      <div className='mb-4 flex flex-wrap items-center justify-between gap-3'>
        <div>
          <Title level={3} className='!mb-1'>Công thức phối trộn</Title>
          <Text type='secondary'>Chọn sản phẩm thành phẩm rồi khai báo các nguyên liệu cấu thành.</Text>
        </div>
        <Button icon={<ArrowLeftOutlined />} onClick={() => navigate("/products")}>
          Danh sách sản phẩm
        </Button>
      </div>

      <Card>
        <Tabs
          activeKey={activeTab}
          onChange={setActiveTab}
          items={[
            {
              key: "list",
              label: "Sản phẩm đã có công thức",
              children: (
                <>
                  <Input.Search
                    allowClear
                    className='mb-4 max-w-xl'
                    placeholder='Tìm theo tên hoặc mã sản phẩm'
                    value={bomSearchTerm}
                    onChange={(event) => setBomSearchTerm(event.target.value)}
                  />
                  <Table
                    rowKey='id'
                    size='middle'
                    dataSource={productsWithBom}
                    columns={productColumns}
                    loading={productsWithBomQuery.isLoading}
                    locale={{
                      emptyText: productsWithBomQuery.isError ? (
                        <Empty description='Không tải được danh sách công thức' />
                      ) : (
                        <Empty description='Chưa có sản phẩm nào được khai báo công thức phối trộn' />
                      ),
                    }}
                    pagination={false}
                  />
                  {productsWithBomQuery.hasNextPage && (
                    <div className='mt-4 text-center'>
                      <Button
                        loading={productsWithBomQuery.isFetchingNextPage}
                        onClick={() => void productsWithBomQuery.fetchNextPage()}
                      >
                        Tải thêm sản phẩm
                      </Button>
                    </div>
                  )}
                </>
              ),
            },
            {
              key: "edit",
              label: "Khai báo / sửa công thức",
              children: (
                <>
                  <div className='mb-5 max-w-2xl'>
                    <label className='mb-2 block font-medium'>
                      Sản phẩm thành phẩm
                    </label>
                    <FormComboBox<ProductBOMFormValues>
                      name='productId'
                      control={control}
                      data={productOptions}
                      isLoading={productsQuery.isLoading}
                      isFetching={productsQuery.isFetching}
                      hasNextPage={productsQuery.hasNextPage}
                      isFetchingNextPage={productsQuery.isFetchingNextPage}
                      fetchNextPage={() => void productsQuery.fetchNextPage()}
                      onSearch={setSearchTerm}
                      enableLoadMore
                      placeholder='Tìm và chọn sản phẩm thành phẩm'
                      className='w-full'
                      onSelectionChange={(value) => {
                        reset({ productId: Number(value), components: [] })
                      }}
                    />
                  </div>

                  {productId ? (
                    selectedProductQuery.isLoading ? (
                      <div className='py-8 text-center'>
                        <Spin />
                      </div>
                    ) : (
                      <form onSubmit={handleSubmit(onSubmit)}>
                        <ProductBOMTable control={control} />
                        <div className='mt-5 flex justify-end'>
                          <Button
                            type='primary'
                            htmlType='submit'
                            icon={<SaveOutlined />}
                            loading={updateProduct.isPending}
                            disabled={selectedProductQuery.isError}
                          >
                            Lưu công thức
                          </Button>
                        </div>
                      </form>
                    )
                  ) : (
                    <div className='rounded border border-dashed p-8 text-center text-gray-500'>
                      Chọn sản phẩm thành phẩm để xem hoặc khai báo công thức
                      phối trộn.
                    </div>
                  )}
              </>
              ),
            },
          ]}
        />
      </Card>
    </div>
  )
}
