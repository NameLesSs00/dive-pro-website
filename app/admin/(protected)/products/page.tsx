'use client';

/* eslint-disable @next/next/no-img-element */

import { FormEvent, useMemo, useState } from 'react';
import {
  FiCheckCircle,
  FiChevronLeft,
  FiChevronRight,
  FiEdit2,
  FiPlus,
  FiSearch,
  FiStar,
  FiTrash2,
  FiX,
} from 'react-icons/fi';
import ApiErrorMessage from '@/components/api/ApiErrorMessage';
import { useCategories } from '@/features/categories/categoryQueries';
import { useMaterials } from '@/features/materials/materialQueries';
import {
  useAddProductColorImages,
  useCreateProductColor,
  useDeleteProductColorImage,
  useDeleteProductColor,
  useProductColors,
  useReorderProductColorImages,
  useUpdateProductColor,
} from '@/features/productColors/productColorQueries';
import { useCreateProduct, useDeleteProduct, useProducts, useUpdateProduct } from '@/features/products/productQueries';
import { useSizes } from '@/features/sizes/sizeQueries';
import { useFins } from '@/features/fins/finQueries';
import { useThicknesses } from '@/features/thicknesses/thicknessQueries';
import { useSubCategories } from '@/features/subCategories/subCategoryQueries';
import { selectAccessToken } from '@/features/auth/authSelectors';
import {
  CreateProductRequest,
  Product,
  ProductColor,
  ProductColorImage,
  ProductType,
  WETSUIT_TYPES,
} from '@/lib/models/product';
import { getApiAssetUrl } from '@/lib/config/api';
import { getProductImage, isWetSuitProduct, sortProductImages } from '@/lib/utils/productDisplay';
import { useAppSelector } from '@/store/hooks';

const pageSize = 10;

type ProductForm = {
  name: string;
  description: string;
  categoryId: string;
  subCategoryId: string;
  materialId: string;
  thicknessIds: string[];
  finIds: string[];
  type: ProductType;
  isFeatured: boolean;
  sizes: string[];
  highlights: string[];
  sections: Array<{
    name: string;
    items: Array<{ key: string; value: string }>;
  }>;
  colors: ProductColorForm[];
};

type ProductColorForm = {
  localId: string;
  id?: number;
  productId?: number;
  colorName: string;
  existingImages: ProductColorImage[];
  newImages: ColorImagePreview[];
  isDeleted?: boolean;
};

type ColorImagePreview = {
  localId: string;
  file: File;
  previewUrl: string;
};

const initialForm: ProductForm = {
  name: '',
  description: '',
  categoryId: '',
  subCategoryId: '',
  materialId: '',
  thicknessIds: [],
  finIds: [],
  type: 'None',
  isFeatured: false,
  sizes: [],
  highlights: [''],
  sections: [{ name: '', items: [{ key: '', value: '' }] }],
  colors: [],
};

function createLocalId(prefix = 'color') {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return `${prefix}-${crypto.randomUUID()}`;
  }

  return `${prefix}-${Date.now()}`;
}

function createEmptyColorForm(): ProductColorForm {
  return {
    localId: createLocalId(),
    colorName: '',
    existingImages: [],
    newImages: [],
  };
}

function createImagePreviews(files: File[]): ColorImagePreview[] {
  return files.map((file) => ({
    localId: createLocalId('image'),
    file,
    previewUrl: URL.createObjectURL(file),
  }));
}

function revokeImagePreviews(colors: ProductColorForm[]) {
  colors.forEach((color) => {
    color.newImages.forEach((image) => URL.revokeObjectURL(image.previewUrl));
  });
}

function toColorForms(colors: ProductColor[] = []): ProductColorForm[] {
  return colors.map((color) => ({
    localId: `color-${color.id}`,
    id: color.id,
    productId: color.productId,
    colorName: color.colorName,
    existingImages: sortProductImages(color.images ?? []),
    newImages: [],
  }));
}

function uniqueTrimmedValues(values: string[]) {
  const seen = new Set<string>();

  return values
    .map((value) => value.trim())
    .filter((value) => {
      if (!value) return false;
      const key = value.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}

function normalizeSections(formSections: ProductForm['sections']) {
  const sections = new Map<string, { name: string; items: Array<{ key: string; value: string }> }>();

  formSections.forEach((section) => {
    const name = section.name.trim();
    const items = section.items
      .map((item) => ({ key: item.key.trim(), value: item.value.trim() }))
      .filter((item) => item.key || item.value);

    if (!name && !items.length) return;

    const sectionKey = name.toLowerCase();
    const currentSection = sections.get(sectionKey) ?? { name, items: [] };
    const existingItems = new Set(currentSection.items.map((item) => `${item.key.toLowerCase()}::${item.value.toLowerCase()}`));

    items.forEach((item) => {
      const itemKey = `${item.key.toLowerCase()}::${item.value.toLowerCase()}`;
      if (existingItems.has(itemKey)) return;
      existingItems.add(itemKey);
      currentSection.items.push(item);
    });

    sections.set(sectionKey, currentSection);
  });

  return Array.from(sections.values());
}

function isExistingColorChanged(color: ProductColorForm, originalColor?: ProductColor) {
  if (!originalColor) return true;
  return color.colorName.trim() !== originalColor.colorName;
}

function toForm(product: Product): ProductForm {
  const isWetsuit = isWetSuitProduct(product.categoryName, product.subCategoryName);

  return {
    name: product.name,
    description: product.description,
    categoryId: String(product.categoryId),
    subCategoryId: String(product.subCategoryId),
    materialId: String(product.materialId),
    thicknessIds: product.thicknesses.map((thickness) => String(thickness.id)),
    finIds: product.fins.map((fin) => String(fin.id)),
    type: isWetsuit ? (product.type === 'Shorty' || product.type === 'Full' ? product.type : 'Shorty') : 'None',
    isFeatured: product.isFeatured,
    sizes: product.sizes.map((size) => String(size.sizeId)),
    highlights: uniqueTrimmedValues(product.highlights).length ? uniqueTrimmedValues(product.highlights) : [''],
    sections: product.sections.length
      ? normalizeSections(
          product.sections.map((section) => ({
          name: section.name,
          items: section.items.length
            ? section.items.map((item) => ({ key: item.key, value: item.value }))
            : [{ key: '', value: '' }],
        })),
        )
      : [{ name: '', items: [{ key: '', value: '' }] }],
    colors: toColorForms(product.colors),
  };
}

function buildPayload(form: ProductForm, canSelectWetsuitType: boolean): CreateProductRequest {
  return {
    name: form.name.trim(),
    description: form.description.trim(),
    categoryId: Number(form.categoryId),
    subCategoryId: Number(form.subCategoryId),
    materialId: Number(form.materialId),
    thicknessIds: form.thicknessIds.map(Number).filter(Boolean),
    finIds: form.finIds.map(Number).filter(Boolean),
    type: canSelectWetsuitType ? (form.type === 'None' ? 'Shorty' : form.type) : 'None',
    isFeatured: form.isFeatured,
    sizes: form.sizes.map(Number).filter(Boolean),
    highlights: uniqueTrimmedValues(form.highlights),
    sections: normalizeSections(form.sections),
  };
}

export default function AdminProductsPage() {
  const token = useAppSelector(selectAccessToken);
  const [pageNumber, setPageNumber] = useState(1);
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [filterCategoryId, setFilterCategoryId] = useState('');
  const [filterSubCategoryId, setFilterSubCategoryId] = useState('');
  const [form, setForm] = useState<ProductForm>(initialForm);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [statusMessage, setStatusMessage] = useState('');
  const [colorError, setColorError] = useState<unknown>(null);
  const [areColorsTouched, setAreColorsTouched] = useState(false);
  const selectedProductId = selectedProduct?.id ?? null;

  const productsQuery = useProducts(token, {
    pageNumber,
    pageSize,
    search,
    categoryId: filterCategoryId ? Number(filterCategoryId) : null,
    subCategoryId: filterSubCategoryId ? Number(filterSubCategoryId) : null,
  });
  const categoriesQuery = useCategories(token, { pageNumber: 1, pageSize: 100, search: '' });
  const subCategoriesQuery = useSubCategories(token, { pageNumber: 1, pageSize: 200, search: '' });
  const materialsQuery = useMaterials(token, { pageNumber: 1, pageSize: 100, search: '' });
  const sizesQuery = useSizes(token, { pageNumber: 1, pageSize: 100, search: '' });
  const finsQuery = useFins(token, { pageNumber: 1, pageSize: 100, search: '' });
  const thicknessesQuery = useThicknesses(token, { pageNumber: 1, pageSize: 100, search: '' });
  const createMutation = useCreateProduct(token);
  const updateMutation = useUpdateProduct(token);
  const deleteMutation = useDeleteProduct(token);
  const createColorMutation = useCreateProductColor(token);
  const updateColorMutation = useUpdateProductColor(token);
  const deleteColorMutation = useDeleteProductColor(token);
  const addColorImagesMutation = useAddProductColorImages(token);
  const deleteColorImageMutation = useDeleteProductColorImage(token);
  const reorderColorImagesMutation = useReorderProductColorImages(token);
  const productColorsQuery = useProductColors(isModalOpen ? selectedProductId : null, token);

  const products = useMemo(() => productsQuery.data?.products ?? [], [productsQuery.data?.products]);
  const categories = useMemo(() => categoriesQuery.data?.categories ?? [], [categoriesQuery.data?.categories]);
  const subCategories = useMemo(
    () => subCategoriesQuery.data?.subCategories ?? [],
    [subCategoriesQuery.data?.subCategories],
  );
  const materials = useMemo(() => materialsQuery.data?.materials ?? [], [materialsQuery.data?.materials]);
  const sizes = useMemo(() => sizesQuery.data?.sizes ?? [], [sizesQuery.data?.sizes]);
  const fins = useMemo(() => finsQuery.data?.fins ?? [], [finsQuery.data?.fins]);
  const thicknesses = useMemo(
    () => thicknessesQuery.data?.thicknesses ?? [],
    [thicknessesQuery.data?.thicknesses],
  );
  const pagination = productsQuery.data?.pagination;
  const totalCount = Number(pagination?.totalCount ?? products.length);
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const isLoadingProductColors = Boolean(selectedProduct && productColorsQuery.isLoading);
  const isSaving =
    createMutation.isPending ||
    updateMutation.isPending ||
    createColorMutation.isPending ||
    updateColorMutation.isPending ||
    deleteColorMutation.isPending ||
    addColorImagesMutation.isPending ||
    deleteColorImageMutation.isPending ||
    reorderColorImagesMutation.isPending;
  const modalError = selectedProduct ? updateMutation.error : createMutation.error;
  const showModalError = selectedProduct ? updateMutation.isError : createMutation.isError;

  const filteredSubCategories = useMemo(() => {
    const categoryId = Number(form.categoryId);
    return subCategories.filter((subCategory) => subCategory.categoryId === categoryId);
  }, [form.categoryId, subCategories]);
  const selectedFormCategory = useMemo(
    () => categories.find((category) => String(category.id) === form.categoryId) ?? null,
    [categories, form.categoryId],
  );
  const selectedFormSubCategory = useMemo(
    () => subCategories.find((subCategory) => String(subCategory.id) === form.subCategoryId) ?? null,
    [form.subCategoryId, subCategories],
  );
  const canSelectWetsuitType = isWetSuitProduct(selectedFormCategory?.name, selectedFormSubCategory?.name);
  const filterSubCategories = useMemo(() => {
    if (!filterCategoryId) return subCategories;
    const categoryId = Number(filterCategoryId);
    return subCategories.filter((subCategory) => subCategory.categoryId === categoryId);
  }, [filterCategoryId, subCategories]);
  const hasActiveFilters = Boolean(search || filterCategoryId || filterSubCategoryId);
  const displayedColors = useMemo(() => {
    if (selectedProduct && !areColorsTouched && productColorsQuery.data) {
      return toColorForms(productColorsQuery.data);
    }

    return form.colors;
  }, [areColorsTouched, form.colors, productColorsQuery.data, selectedProduct]);

  const openCreateModal = () => {
    const firstCategory = categories[0] ?? null;
    const firstCategoryId = firstCategory?.id ? String(firstCategory.id) : '';
    const firstSubCategory = subCategories.find((subCategory) => subCategory.categoryId === Number(firstCategoryId)) ?? null;
    const initialIsWetsuit = isWetSuitProduct(firstCategory?.name, firstSubCategory?.name);
    setSelectedProduct(null);
    setForm({
      ...initialForm,
      categoryId: firstCategoryId,
      subCategoryId: firstSubCategory?.id ? String(firstSubCategory.id) : '',
      materialId: materials[0]?.id ? String(materials[0].id) : '',
      type: initialIsWetsuit ? 'Shorty' : 'None',
      colors: [createEmptyColorForm()],
    });
    createMutation.reset();
    updateMutation.reset();
    createColorMutation.reset();
    updateColorMutation.reset();
    deleteColorMutation.reset();
    setColorError(null);
    setAreColorsTouched(false);
    setStatusMessage('');
    setIsModalOpen(true);
  };

  const openEditModal = (product: Product) => {
    setSelectedProduct(product);
    setForm(toForm(product));
    createMutation.reset();
    updateMutation.reset();
    createColorMutation.reset();
    updateColorMutation.reset();
    deleteColorMutation.reset();
    setColorError(null);
    setAreColorsTouched(false);
    setStatusMessage('');
    setIsModalOpen(true);
  };

  const closeModal = () => {
    if (isSaving) return;
    revokeImagePreviews(form.colors);
    setIsModalOpen(false);
    setSelectedProduct(null);
    setForm(initialForm);
    setColorError(null);
    setAreColorsTouched(false);
  };

  const updateForm = <K extends keyof ProductForm>(field: K, value: ProductForm[K]) => {
    setForm((current) => ({ ...current, [field]: value }));
  };

  const updateHighlights = (updater: (highlights: string[]) => string[]) => {
    setForm((current) => ({ ...current, highlights: updater(current.highlights) }));
  };

  const updateSections = (updater: (sections: ProductForm['sections']) => ProductForm['sections']) => {
    setForm((current) => ({ ...current, sections: updater(current.sections) }));
  };

  const addSection = () => {
    updateSections((sections) => [...sections, { name: '', items: [{ key: '', value: '' }] }]);
  };

  const removeSection = (sectionIndex: number) => {
    updateSections((sections) => sections.filter((_, index) => index !== sectionIndex));
  };

  const updateSectionName = (sectionIndex: number, name: string) => {
    updateSections((sections) =>
      sections.map((section, index) => (index === sectionIndex ? { ...section, name } : section)),
    );
  };

  const addSectionItem = (sectionIndex: number) => {
    updateSections((sections) =>
      sections.map((section, index) =>
        index === sectionIndex ? { ...section, items: [...section.items, { key: '', value: '' }] } : section,
      ),
    );
  };

  const removeSectionItem = (sectionIndex: number, itemIndex: number) => {
    updateSections((sections) =>
      sections.map((section, index) =>
        index === sectionIndex
          ? { ...section, items: section.items.filter((_, rowIndex) => rowIndex !== itemIndex) }
          : section,
      ),
    );
  };

  const updateSectionItem = (
    sectionIndex: number,
    itemIndex: number,
    field: 'key' | 'value',
    value: string,
  ) => {
    updateSections((sections) =>
      sections.map((section, index) =>
        index === sectionIndex
          ? {
              ...section,
              items: section.items.map((item, rowIndex) =>
                rowIndex === itemIndex ? { ...item, [field]: value } : item,
              ),
            }
          : section,
      ),
    );
  };

  const handleCategoryChange = (categoryId: string) => {
    const nextCategory = categories.find((category) => String(category.id) === categoryId) ?? null;
    const nextSubCategory = subCategories.find((subCategory) => subCategory.categoryId === Number(categoryId)) ?? null;
    const nextIsWetsuit = isWetSuitProduct(nextCategory?.name, nextSubCategory?.name);
    setForm((current) => ({
      ...current,
      categoryId,
      subCategoryId: nextSubCategory?.id ? String(nextSubCategory.id) : '',
      type: nextIsWetsuit ? (current.type === 'None' ? 'Shorty' : current.type) : 'None',
    }));
  };

  const handleSubCategoryChange = (subCategoryId: string) => {
    const nextCategory = categories.find((category) => String(category.id) === form.categoryId) ?? null;
    const nextSubCategory = subCategories.find((subCategory) => String(subCategory.id) === subCategoryId) ?? null;
    const nextIsWetsuit = isWetSuitProduct(nextCategory?.name, nextSubCategory?.name);
    setForm((current) => ({
      ...current,
      subCategoryId,
      type: nextIsWetsuit ? (current.type === 'None' ? 'Shorty' : current.type) : 'None',
    }));
  };

  const updateColorForm = (localId: string, updater: (color: ProductColorForm) => ProductColorForm) => {
    setAreColorsTouched(true);
    setForm((current) => {
      const baseColors = areColorsTouched ? current.colors : displayedColors;
      return {
        ...current,
        colors: baseColors.map((color) => (color.localId === localId ? updater(color) : color)),
      };
    });
  };

  const addColorForm = () => {
    setAreColorsTouched(true);
    setForm((current) => ({
      ...current,
      colors: [...(areColorsTouched ? current.colors : displayedColors), createEmptyColorForm()],
    }));
  };

  const removeColorForm = (localId: string) => {
    setAreColorsTouched(true);
    setForm((current) => {
      const baseColors = areColorsTouched ? current.colors : displayedColors;
      return {
        ...current,
        colors: baseColors
          .map((color) => {
          if (color.localId !== localId) return color;
          if (!color.id) revokeImagePreviews([color]);
          return { ...color, isDeleted: Boolean(color.id) };
        })
          .filter((color) => color.id || color.localId !== localId),
      };
    });
  };

  const addImagesToColor = (localId: string, files: File[]) => {
    if (!files.length) return;
    const previews = createImagePreviews(files);
    updateColorForm(localId, (current) => ({
      ...current,
      newImages: [...current.newImages, ...previews],
    }));
  };

  const removeNewImageFromColor = (localId: string, imageLocalId: string) => {
    updateColorForm(localId, (current) => {
      const removedImage = current.newImages.find((image) => image.localId === imageLocalId);
      if (removedImage) URL.revokeObjectURL(removedImage.previewUrl);

      return {
        ...current,
        newImages: current.newImages.filter((image) => image.localId !== imageLocalId),
      };
    });
  };

  const moveSavedImage = (localId: string, imageId: number, direction: 'left' | 'right') => {
    updateColorForm(localId, (current) => {
      const images = [...current.existingImages];
      const currentIndex = images.findIndex((image) => image.id === imageId);
      const nextIndex = direction === 'left' ? currentIndex - 1 : currentIndex + 1;
      if (currentIndex < 0 || nextIndex < 0 || nextIndex >= images.length) return current;

      [images[currentIndex], images[nextIndex]] = [images[nextIndex], images[currentIndex]];
      return { ...current, existingImages: images };
    });
  };

  const setSavedImageAsHero = (localId: string, imageId: number) => {
    updateColorForm(localId, (current) => {
      const heroImage = current.existingImages.find((image) => image.id === imageId);
      if (!heroImage) return current;

      return {
        ...current,
        existingImages: [
          heroImage,
          ...current.existingImages.filter((image) => image.id !== imageId),
        ],
      };
    });
  };

  const syncProductColors = async (productId: number, colors: ProductColorForm[], originalColors: ProductColor[] = []) => {
    const originalColorMap = new Map(originalColors.map((color) => [color.id, color]));
    const deletedColors = colors.filter((color) => color.id && color.isDeleted);
    const activeColors = colors.filter((color) => !color.isDeleted && color.colorName.trim());
    const existingColors = activeColors.filter((color) => color.id);
    const changedExistingColors = existingColors.filter((color) => {
      return isExistingColorChanged(color, originalColorMap.get(Number(color.id)));
    });
    const newColors = activeColors.filter((color) => !color.id);

    await Promise.all(
      deletedColors.map((color) =>
        deleteColorMutation.mutateAsync({ id: Number(color.id), productId: color.productId ?? productId }),
      ),
    );

    await Promise.all(
      changedExistingColors.map((color) =>
        updateColorMutation.mutateAsync({
          id: Number(color.id),
          payload: {
            colorName: color.colorName,
          },
        }),
      ),
    );

    await Promise.all(
      existingColors.map(async (color) => {
        const colorId = Number(color.id);
        const originalColor = originalColorMap.get(colorId);
        const originalImages = sortProductImages(originalColor?.images ?? []);
        const retainedIds = new Set(color.existingImages.map((image) => image.id));
        const deletedImages = originalImages.filter((image) => !retainedIds.has(image.id));

        await Promise.all(
          deletedImages.map((image) =>
            deleteColorImageMutation.mutateAsync({ productColorId: colorId, imageId: image.id }),
          ),
        );

        const originalRetainedIds = originalImages
          .filter((image) => retainedIds.has(image.id))
          .map((image) => image.id)
          .join(',');
        const nextRetainedIds = color.existingImages.map((image) => image.id).join(',');

        if (color.existingImages.length > 0 && (originalRetainedIds !== nextRetainedIds || deletedImages.length > 0)) {
          await reorderColorImagesMutation.mutateAsync({
            productColorId: colorId,
            payload: {
              imageOrders: color.existingImages.map((image, index) => ({
                imageId: image.id,
                displayOrder: index + 1,
              })),
            },
          });
        }

        if (color.newImages.length) {
          await addColorImagesMutation.mutateAsync({
            productColorId: colorId,
            payload: { images: color.newImages.map((image) => image.file) },
          });
        }
      }),
    );

    await Promise.all(
      newColors.map((color) =>
        createColorMutation.mutateAsync({
          productId,
          colorName: color.colorName,
          images: color.newImages.map((image) => image.file),
        }),
      ),
    );
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setColorError(null);
    const payload = buildPayload(form, canSelectWetsuitType);
    const colorsForSubmit = areColorsTouched ? form.colors : displayedColors;
    if (!payload.categoryId || !payload.subCategoryId || !payload.materialId) return;

    if (selectedProduct) {
      // UPDATE PATH — keep product errors and color errors in separate states
      let updatedProduct: Product;
      try {
        updatedProduct = await updateMutation.mutateAsync({ id: selectedProduct.id, payload });
      } catch {
        // updateMutation.error is already set; ApiErrorMessage renders it via showModalError
        return;
      }

      if (areColorsTouched) {
        try {
          await syncProductColors(updatedProduct.id, colorsForSubmit, productColorsQuery.data ?? selectedProduct.colors ?? []);
        } catch (error) {
          setColorError(error);
          return;
        }
      }

      setStatusMessage('Product updated successfully.');
      closeModal();
      return;
    }

    // CREATE PATH — keep product errors and color errors in separate states
    let createdProduct: Product;
    try {
      createdProduct = await createMutation.mutateAsync(payload);
    } catch {
      // createMutation.error is already set; ApiErrorMessage renders it via showModalError
      return;
    }

    try {
      await syncProductColors(createdProduct.id, colorsForSubmit);
    } catch (error) {
      setColorError(error);
      return;
    }

    setStatusMessage('Product created successfully.');
    closeModal();
  };

  const handleSearchSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setPageNumber(1);
    setSearch(searchInput.trim());
  };

  const handleFilterCategoryChange = (value: string) => {
    setFilterCategoryId(value);
    setFilterSubCategoryId('');
    setPageNumber(1);
  };

  const handleFilterSubCategoryChange = (value: string) => {
    setFilterSubCategoryId(value);
    if (value && !filterCategoryId) {
      const matched = subCategories.find((subCategory) => String(subCategory.id) === value);
      if (matched) {
        setFilterCategoryId(String(matched.categoryId));
      }
    }
    setPageNumber(1);
  };

  const clearListFilters = () => {
    setSearchInput('');
    setSearch('');
    setFilterCategoryId('');
    setFilterSubCategoryId('');
    setPageNumber(1);
  };

  return (
    <div className="space-y-6">
      <div className="rounded-lg border border-[#D9E4F5] bg-white p-6 shadow-[0_18px_50px_rgba(0,17,58,0.08)] md:p-8">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="text-sm font-bold uppercase text-[#0037AD]">Catalog setup</p>
            <h1 className="mt-2 text-3xl font-bold text-[#00113A] md:text-4xl">Products</h1>
            <p className="mt-3 max-w-2xl text-[#5E6675]">
              Manage product details, filters, sizes, highlights, and specification sections.
            </p>
          </div>
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex h-11 w-fit items-center justify-center gap-2 rounded-lg bg-[#0037AD] px-5 font-bold text-white transition-colors hover:bg-[#00267A]"
          >
            <FiPlus className="h-4 w-4" />
            Create product
          </button>
        </div>
      </div>

      <section className="rounded-lg border border-[#D9E4F5] bg-white p-4 shadow-[0_12px_34px_rgba(0,17,58,0.05)] md:p-6">
        <div className="mb-5 flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex flex-1 flex-col gap-3 lg:flex-row lg:items-center">
            <form className="flex w-full gap-2 lg:max-w-sm" onSubmit={handleSearchSubmit}>
              <label className="relative block flex-1">
                <FiSearch className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#0037AD]" />
                <input
                  value={searchInput}
                  onChange={(event) => setSearchInput(event.target.value)}
                  className="h-11 w-full rounded-lg border border-[#D9E4F5] bg-[#F7FAFF] pl-11 pr-4 text-[#00113A] outline-none focus:border-[#0037AD] focus:bg-white"
                  placeholder="Search products"
                />
              </label>
              <button type="submit" className="h-11 rounded-lg border border-[#D9E4F5] px-5 font-bold text-[#0037AD] hover:bg-[#EAF1FF]">
                Search
              </button>
            </form>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:flex lg:items-center">
              <select
                value={filterCategoryId}
                onChange={(event) => handleFilterCategoryChange(event.target.value)}
                aria-label="Filter by category"
                className="h-11 min-w-[180px] rounded-lg border border-[#D9E4F5] bg-[#F7FAFF] px-3 text-sm font-semibold text-[#00113A] outline-none focus:border-[#0037AD] focus:bg-white"
              >
                <option value="">All categories</option>
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </select>

              <select
                value={filterSubCategoryId}
                onChange={(event) => handleFilterSubCategoryChange(event.target.value)}
                aria-label="Filter by subcategory"
                disabled={filterSubCategories.length === 0}
                className="h-11 min-w-[190px] rounded-lg border border-[#D9E4F5] bg-[#F7FAFF] px-3 text-sm font-semibold text-[#00113A] outline-none focus:border-[#0037AD] focus:bg-white disabled:cursor-not-allowed disabled:opacity-60"
              >
                <option value="">
                  {filterCategoryId && filterSubCategories.length === 0 ? 'No subcategories' : 'All subcategories'}
                </option>
                {filterSubCategories.map((subCategory) => (
                  <option key={subCategory.id} value={subCategory.id}>
                    {subCategory.name}
                  </option>
                ))}
              </select>
            </div>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearListFilters}
                className="inline-flex h-11 w-fit items-center gap-1.5 rounded-lg border border-[#D9E4F5] px-4 text-sm font-bold text-[#0037AD] transition-colors hover:bg-[#EAF1FF]"
              >
                <FiX className="h-4 w-4" />
                Reset
              </button>
            )}
          </div>
          <p className="text-sm font-semibold text-[#5E6675] whitespace-nowrap">{totalCount} products</p>
        </div>

        {statusMessage && (
          <div className="mb-5 flex gap-3 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
            <FiCheckCircle className="mt-0.5 h-5 w-5 flex-shrink-0 text-emerald-700" />
            <span className="font-semibold">{statusMessage}</span>
          </div>
        )}

        {productsQuery.isError && <ApiErrorMessage error={productsQuery.error} title="Could not load products" />}
        {deleteMutation.isError && <ApiErrorMessage error={deleteMutation.error} title="Could not delete product" />}

        {productsQuery.isLoading ? (
          <div className="space-y-3">
            <div className="h-14 rounded-lg bg-[#F2F6FF]" />
            <div className="h-32 rounded-lg bg-[#F7FAFF]" />
            <div className="h-32 rounded-lg bg-[#F7FAFF]" />
          </div>
        ) : products.length ? (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1180px] table-fixed border-separate border-spacing-y-3 text-left">
                <thead>
                  <tr className="text-sm text-[#5E6675]">
                    <th className="w-[170px] rounded-l-lg bg-[#F7FAFF] px-4 py-3 font-bold">Preview</th>
                    <th className="w-[240px] bg-[#F7FAFF] px-4 py-3 font-bold">Product</th>
                    <th className="w-[180px] bg-[#F7FAFF] px-4 py-3 font-bold">Category</th>
                    <th className="w-[150px] bg-[#F7FAFF] px-4 py-3 font-bold">Material</th>
                    <th className="w-[110px] bg-[#F7FAFF] px-4 py-3 font-bold">Type</th>
                    <th className="w-[160px] bg-[#F7FAFF] px-4 py-3 font-bold">Sizes</th>
                    <th className="w-[120px] bg-[#F7FAFF] px-4 py-3 text-center font-bold">Featured</th>
                    <th className="w-[150px] rounded-r-lg bg-[#F7FAFF] px-4 py-3 text-right font-bold">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {products.map((product) => (
                    <tr key={product.id} className="group">
                      <td className="rounded-l-lg border-y border-l border-[#E5ECF8] bg-white px-4 py-3 group-hover:bg-[#FBFCFF]">
                        <div className="h-24 w-32 overflow-hidden rounded-lg border border-[#D9E4F5] bg-[#F7FAFF]">
                          <img src={getProductImage(product)} alt={product.name} className="h-full w-full object-contain p-2" />
                        </div>
                      </td>
                      <td className="border-y border-[#E5ECF8] bg-white px-4 py-3 group-hover:bg-[#FBFCFF]">
                        <p className="break-words text-lg font-bold text-[#00113A] [overflow-wrap:anywhere]">{product.name}</p>
                        <p className="mt-1 line-clamp-2 text-sm text-[#5E6675]">{product.description}</p>
                        <p className="mt-2 text-xs font-bold uppercase tracking-[0.12em] text-[#0037AD]">
                          {product.colors.length} colors
                        </p>
                      </td>
                      <td className="border-y border-[#E5ECF8] bg-white px-4 py-3 group-hover:bg-[#FBFCFF]">
                        <p className="font-bold text-[#00113A]">{product.categoryName}</p>
                        <p className="text-sm text-[#5E6675]">{product.subCategoryName}</p>
                      </td>
                      <td className="border-y border-[#E5ECF8] bg-white px-4 py-3 font-bold text-[#00113A] group-hover:bg-[#FBFCFF]">{product.materialName}</td>
                      <td className="border-y border-[#E5ECF8] bg-white px-4 py-3 font-bold group-hover:bg-[#FBFCFF]">
                        {product.type && product.type !== 'None' ? (
                          <span className="text-[#0037AD]">{product.type}</span>
                        ) : (
                          <span className="text-[#9EA3A9]">—</span>
                        )}
                      </td>
                      <td className="border-y border-[#E5ECF8] bg-white px-4 py-3 text-sm text-[#5E6675] group-hover:bg-[#FBFCFF]">
                        {product.sizes.map((size) => size.name).join(', ') || 'No sizes'}
                      </td>
                      <td className="border-y border-[#E5ECF8] bg-white px-4 py-3 text-center group-hover:bg-[#FBFCFF]">
                        <span className={`rounded-full px-3 py-1 text-xs font-bold ${product.isFeatured ? 'bg-emerald-50 text-emerald-700' : 'bg-[#F6F8FC] text-[#5E6675]'}`}>
                          {product.isFeatured ? 'Yes' : 'No'}
                        </span>
                      </td>
                      <td className="rounded-r-lg border-y border-r border-[#E5ECF8] bg-white px-4 py-3 text-right group-hover:bg-[#FBFCFF]">
                        {confirmDeleteId === product.id ? (
                          <div className="flex justify-end gap-2">
                            <button type="button" onClick={() => setConfirmDeleteId(null)} className="rounded-lg border border-[#D9E4F5] px-4 py-2 text-sm font-bold text-[#384152]">Cancel</button>
                            <button
                              type="button"
                              onClick={() => deleteMutation.mutate(product.id, { onSuccess: () => setConfirmDeleteId(null) })}
                              className="rounded-lg bg-red-600 px-4 py-2 text-sm font-bold text-white"
                            >
                              Delete
                            </button>
                          </div>
                        ) : (
                          <div className="flex justify-end gap-2">
                            <button type="button" onClick={() => openEditModal(product)} className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-[#EAF1FF] text-[#0037AD]">
                              <FiEdit2 className="h-5 w-5" />
                            </button>
                            <button type="button" onClick={() => setConfirmDeleteId(product.id)} className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-red-50 text-red-600">
                              <FiTrash2 className="h-5 w-5" />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="mt-5 flex items-center justify-between border-t border-[#E5ECF8] pt-4">
              <p className="text-sm font-semibold text-[#5E6675]">Page {pageNumber} of {totalPages}</p>
              <div className="flex gap-2">
                <button type="button" disabled={pageNumber <= 1} onClick={() => setPageNumber((current) => Math.max(1, current - 1))} className="h-10 rounded-lg border border-[#D9E4F5] px-4 text-sm font-bold text-[#0037AD] disabled:opacity-50">Previous</button>
                <button type="button" disabled={pageNumber >= totalPages} onClick={() => setPageNumber((current) => Math.min(totalPages, current + 1))} className="h-10 rounded-lg border border-[#D9E4F5] px-4 text-sm font-bold text-[#0037AD] disabled:opacity-50">Next</button>
              </div>
            </div>
          </>
        ) : (
          <div className="rounded-lg bg-[#F7FAFF] px-6 py-12 text-center">
            <h2 className="text-xl font-bold text-[#00113A]">No products yet</h2>
            <p className="mt-2 text-[#5E6675]">Create the first product from the popup.</p>
          </div>
        )}
      </section>

      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#00113A]/45 px-4 py-6">
          <div className="max-h-[92vh] w-full max-w-5xl overflow-hidden rounded-lg border border-[#D9E4F5] bg-white shadow-[0_24px_80px_rgba(0,17,58,0.18)]">
            <div className="flex items-center justify-between border-b border-[#E5ECF8] px-5 py-4">
              <div>
                <h2 className="text-xl font-bold text-[#00113A]">{selectedProduct ? 'Edit product' : 'Create product'}</h2>
                <p className="mt-1 text-sm text-[#5E6675]">Manage product details, colors, and images.</p>
              </div>
              <button type="button" onClick={closeModal} className="flex h-9 w-9 items-center justify-center rounded-lg text-[#384152] hover:bg-[#F6F8FC]">
                <FiX className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="max-h-[calc(92vh-82px)] space-y-5 overflow-y-auto p-5">
              {showModalError && <ApiErrorMessage error={modalError} title={selectedProduct ? 'Could not update product' : 'Could not create product'} />}
              {colorError !== null && <ApiErrorMessage error={colorError} title="Could not save product colors" />}
              {productColorsQuery.isError && selectedProduct && (
                <ApiErrorMessage error={productColorsQuery.error} title="Could not load product colors" />
              )}

              <div className="grid gap-4 md:grid-cols-2">
                <label className="block">
                  <span className="mb-2 block text-sm font-bold text-[#00113A]">Name</span>
                  <input value={form.name} onChange={(event) => updateForm('name', event.target.value)} required className="h-12 w-full rounded-lg border border-[#D9E4F5] bg-[#F7FAFF] px-4 text-[#00113A] outline-none focus:border-[#0037AD]" />
                </label>
                <label className="block">
                  <span className="mb-2 block text-sm font-bold text-[#00113A]">Material</span>
                  <select value={form.materialId} onChange={(event) => updateForm('materialId', event.target.value)} required className="h-12 w-full rounded-lg border border-[#D9E4F5] bg-[#F7FAFF] px-4 text-[#00113A] outline-none focus:border-[#0037AD]">
                    <option value="">Select material</option>
                    {materials.map((material) => <option key={material.id} value={material.id}>{material.name}</option>)}
                  </select>
                </label>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <fieldset className="rounded-lg border border-[#E5ECF8] bg-[#F7FAFF] p-4">
                  <legend className="px-1 text-sm font-bold text-[#00113A]">
                    Thicknesses <span className="font-normal text-[#5E6675]">(Optional)</span>
                  </legend>
                  <p className="mb-3 text-xs text-[#5E6675]">Select every thickness that applies.</p>
                  <div className="flex min-h-12 flex-wrap gap-2">
                    {thicknesses.map((thickness) => {
                      const value = String(thickness.id);
                      const checked = form.thicknessIds.includes(value);
                      return (
                        <label
                          key={thickness.id}
                          className={`inline-flex h-7 cursor-pointer items-center rounded-full border px-2.5 text-xs font-bold leading-none transition-colors ${
                            checked
                              ? 'border-[#0037AD] bg-[#EAF1FF] text-[#0037AD]'
                              : 'border-[#D9E4F5] bg-white text-[#5E6675] hover:border-[#0037AD]'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(event) =>
                              updateForm(
                                'thicknessIds',
                                event.target.checked
                                  ? [...form.thicknessIds, value]
                                  : form.thicknessIds.filter((id) => id !== value),
                              )
                            }
                            className="sr-only"
                          />
                          {thickness.value}
                        </label>
                      );
                    })}
                    {thicknesses.length === 0 && (
                      <p className="text-sm font-semibold text-[#5E6675]">No thicknesses available.</p>
                    )}
                  </div>
                </fieldset>

                <fieldset className="rounded-lg border border-[#E5ECF8] bg-[#F7FAFF] p-4">
                  <legend className="px-1 text-sm font-bold text-[#00113A]">
                    Fins <span className="font-normal text-[#5E6675]">(Optional)</span>
                  </legend>
                  <p className="mb-3 text-xs text-[#5E6675]">Select every fin size that applies.</p>
                  <div className="flex min-h-12 flex-wrap gap-2">
                    {fins.map((fin) => {
                      const value = String(fin.id);
                      const checked = form.finIds.includes(value);
                      return (
                        <label
                          key={fin.id}
                          className={`inline-flex h-7 cursor-pointer items-center rounded-full border px-2.5 text-xs font-bold leading-none transition-colors ${
                            checked
                              ? 'border-[#0037AD] bg-[#EAF1FF] text-[#0037AD]'
                              : 'border-[#D9E4F5] bg-white text-[#5E6675] hover:border-[#0037AD]'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(event) =>
                              updateForm(
                                'finIds',
                                event.target.checked
                                  ? [...form.finIds, value]
                                  : form.finIds.filter((id) => id !== value),
                              )
                            }
                            className="sr-only"
                          />
                          {fin.value}
                        </label>
                      );
                    })}
                    {fins.length === 0 && (
                      <p className="text-sm font-semibold text-[#5E6675]">No fins available.</p>
                    )}
                  </div>
                </fieldset>
              </div>

              <label className="block">
                <span className="mb-2 block text-sm font-bold text-[#00113A]">Description</span>
                <textarea value={form.description} onChange={(event) => updateForm('description', event.target.value)} required rows={4} className="w-full rounded-lg border border-[#D9E4F5] bg-[#F7FAFF] px-4 py-3 text-[#00113A] outline-none focus:border-[#0037AD]" />
              </label>

              <div className={`grid gap-4 ${canSelectWetsuitType ? 'md:grid-cols-3' : 'md:grid-cols-2'}`}>
                <label className="block">
                  <span className="mb-2 block text-sm font-bold text-[#00113A]">Category</span>
                  <select value={form.categoryId} onChange={(event) => handleCategoryChange(event.target.value)} required className="h-12 w-full rounded-lg border border-[#D9E4F5] bg-[#F7FAFF] px-4 text-[#00113A] outline-none focus:border-[#0037AD]">
                    <option value="">Select category</option>
                    {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
                  </select>
                </label>
                <label className="block">
                  <span className="mb-2 block text-sm font-bold text-[#00113A]">Subcategory</span>
                  <select value={form.subCategoryId} onChange={(event) => handleSubCategoryChange(event.target.value)} required className="h-12 w-full rounded-lg border border-[#D9E4F5] bg-[#F7FAFF] px-4 text-[#00113A] outline-none focus:border-[#0037AD]">
                    <option value="">Select subcategory</option>
                    {filteredSubCategories.map((subCategory) => <option key={subCategory.id} value={subCategory.id}>{subCategory.name}</option>)}
                  </select>
                </label>
                {canSelectWetsuitType && (
                  <label className="block">
                    <span className="mb-2 block text-sm font-bold text-[#00113A]">Type</span>
                    <select value={form.type === 'None' ? 'Shorty' : form.type} onChange={(event) => updateForm('type', event.target.value as Product['type'])} className="h-12 w-full rounded-lg border border-[#D9E4F5] bg-[#F7FAFF] px-4 text-[#00113A] outline-none focus:border-[#0037AD]">
                      {WETSUIT_TYPES.map((type) => (
                        <option key={type} value={type}>{type}</option>
                      ))}
                    </select>
                  </label>
                )}
              </div>

              <div className="rounded-lg border border-[#E5ECF8] bg-[#F7FAFF] p-4">
                <div className="mb-3 flex items-center justify-between">
                  <h3 className="font-bold text-[#00113A]">Sizes</h3>
                  <label className="flex items-center gap-2 text-sm font-bold text-[#0037AD]">
                    <input type="checkbox" checked={form.isFeatured} onChange={(event) => updateForm('isFeatured', event.target.checked)} />
                    Featured
                  </label>
                </div>
                <div className="flex flex-wrap gap-2">
                  {sizes.map((size) => {
                    const value = String(size.id);
                    const checked = form.sizes.includes(value);
                    return (
                      <label key={size.id} className={`rounded-full border px-4 py-2 text-sm font-bold ${checked ? 'border-[#0037AD] bg-[#EAF1FF] text-[#0037AD]' : 'border-[#D9E4F5] bg-white text-[#5E6675]'}`}>
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(event) => {
                            updateForm('sizes', event.target.checked ? [...form.sizes, value] : form.sizes.filter((sizeId) => sizeId !== value));
                          }}
                          className="sr-only"
                        />
                        {size.name}
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-lg border border-[#E5ECF8] p-4">
                <div className="mb-3 flex items-center justify-between gap-3">
                  <h3 className="font-bold text-[#00113A]">Colors</h3>
                  <button
                    type="button"
                    onClick={addColorForm}
                    disabled={isLoadingProductColors}
                    className="text-sm font-bold text-[#0037AD] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Add color
                  </button>
                </div>

                {productColorsQuery.isLoading && selectedProduct ? (
                  <div className="space-y-3">
                    <div className="h-24 animate-pulse rounded-lg bg-[#F7FAFF]" />
                    <div className="h-24 animate-pulse rounded-lg bg-[#F7FAFF]" />
                  </div>
                ) : (
                  <div className="space-y-4">
                    {displayedColors.filter((color) => !color.isDeleted).length === 0 && (
                      <div className="rounded-lg bg-[#F7FAFF] px-4 py-8 text-center">
                        <p className="font-bold text-[#00113A]">No colors added</p>
                      </div>
                    )}

                    {displayedColors
                      .filter((color) => !color.isDeleted)
                      .map((color) => (
                        <div key={color.localId} className="rounded-lg bg-[#F7FAFF] p-4">
                          <div className="mb-4 grid gap-3 md:grid-cols-[1fr_auto] md:items-end">
                            <label className="block">
                              <span className="mb-2 block text-sm font-bold text-[#00113A]">Color name</span>
                              <input
                                value={color.colorName}
                                onChange={(event) =>
                                  updateColorForm(color.localId, (current) => ({ ...current, colorName: event.target.value }))
                                }
                                className="h-11 w-full rounded-lg border border-[#D9E4F5] bg-white px-4 outline-none focus:border-[#0037AD]"
                                placeholder="Black"
                              />
                            </label>
                            <button
                              type="button"
                              onClick={() => removeColorForm(color.localId)}
                              className="h-11 rounded-lg border border-red-200 bg-white px-4 text-sm font-bold text-red-600 hover:bg-red-50"
                            >
                              Remove color
                            </button>
                          </div>

                          {color.existingImages.length > 0 && (
                            <div className="mb-4">
                              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                                <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#5E6675]">Saved images</p>
                                <p className="text-xs font-semibold text-[#5E6675]">
                                  First image is used as the hero / card image.
                                </p>
                              </div>
                              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-5">
                                {color.existingImages.map((image, imageIndex) => {
                                  const isHero = imageIndex === 0;
                                  const isLast = imageIndex === color.existingImages.length - 1;

                                  return (
                                    <div
                                      key={image.id}
                                      className={`flex flex-col overflow-hidden rounded-lg border bg-white transition-all ${
                                        isHero
                                          ? 'border-[#0037AD] ring-2 ring-[#0037AD]/20'
                                          : 'border-[#D9E4F5]'
                                      }`}
                                    >
                                      <div className="relative h-24 w-full bg-white">
                                        <img
                                          src={getApiAssetUrl(image.imageUrl)}
                                          alt={color.colorName || 'Product color'}
                                          className="h-full w-full object-contain p-2"
                                        />
                                        {isHero && (
                                          <span className="absolute left-1 top-1 inline-flex items-center gap-1 rounded bg-[#0037AD] px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white shadow">
                                            <FiStar className="h-2.5 w-2.5 fill-current" />
                                            Hero
                                          </span>
                                        )}
                                        <button
                                          type="button"
                                          onClick={() =>
                                            updateColorForm(color.localId, (current) => ({
                                              ...current,
                                              existingImages: current.existingImages.filter(
                                                (savedImage) => savedImage.id !== image.id,
                                              ),
                                            }))
                                          }
                                          className="absolute right-1 top-1 flex h-7 w-7 items-center justify-center rounded-md bg-white text-red-600 shadow hover:bg-red-50"
                                          aria-label="Remove image"
                                        >
                                          <FiX className="h-4 w-4" />
                                        </button>
                                      </div>

                                      <div className="flex items-center gap-1 border-t border-[#E5ECF8] bg-[#F7FAFF] p-1">
                                        <button
                                          type="button"
                                          disabled={isHero}
                                          onClick={() => moveSavedImage(color.localId, image.id, 'left')}
                                          className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded bg-white text-[#0037AD] shadow-sm hover:bg-[#EAF1FF] disabled:cursor-not-allowed disabled:opacity-40"
                                          aria-label="Move image left"
                                          title="Move left"
                                        >
                                          <FiChevronLeft className="h-3.5 w-3.5" />
                                        </button>

                                        <button
                                          type="button"
                                          disabled={isHero}
                                          onClick={() => setSavedImageAsHero(color.localId, image.id)}
                                          className={`flex h-6 flex-1 items-center justify-center gap-1 rounded px-1 text-[10px] font-bold transition-colors ${
                                            isHero
                                              ? 'bg-[#0037AD] text-white'
                                              : 'bg-white text-[#0037AD] shadow-sm hover:bg-[#EAF1FF]'
                                          }`}
                                          title={isHero ? 'Current hero image' : 'Make this the first (hero) image'}
                                        >
                                          <FiStar className={`h-2.5 w-2.5 ${isHero ? 'fill-current' : ''}`} />
                                          {isHero ? 'Hero' : 'Set Hero'}
                                        </button>

                                        <button
                                          type="button"
                                          disabled={isLast}
                                          onClick={() => moveSavedImage(color.localId, image.id, 'right')}
                                          className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded bg-white text-[#0037AD] shadow-sm hover:bg-[#EAF1FF] disabled:cursor-not-allowed disabled:opacity-40"
                                          aria-label="Move image right"
                                          title="Move right"
                                        >
                                          <FiChevronRight className="h-3.5 w-3.5" />
                                        </button>
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          )}

                          <div>
                            <label className="block">
                              <span className="mb-2 block text-xs font-bold uppercase tracking-[0.14em] text-[#5E6675]">
                                Add images
                              </span>
                              <input
                                type="file"
                                accept="image/*"
                                multiple
                                onChange={(event) => {
                                  const files = Array.from(event.target.files ?? []);
                                  addImagesToColor(color.localId, files);
                                  event.target.value = '';
                                }}
                                className="block w-full rounded-lg border border-dashed border-[#BFD0EC] bg-white px-4 py-3 text-sm font-semibold text-[#5E6675] file:mr-4 file:rounded-lg file:border-0 file:bg-[#0037AD] file:px-4 file:py-2 file:font-bold file:text-white"
                              />
                            </label>

                            {color.newImages.length > 0 && (
                              <div className="mt-3">
                                <p className="mb-2 text-xs font-bold uppercase tracking-[0.14em] text-[#5E6675]">
                                  New image previews
                                </p>
                                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-5">
                                  {color.newImages.map((image) => (
                                    <div
                                      key={image.localId}
                                      className="relative h-24 overflow-hidden rounded-lg border border-[#D9E4F5] bg-white"
                                    >
                                      <img
                                        src={image.previewUrl}
                                        alt={image.file.name}
                                        className="h-full w-full object-contain p-1"
                                      />
                                      <button
                                        type="button"
                                        onClick={() => removeNewImageFromColor(color.localId, image.localId)}
                                        className="absolute right-1 top-1 flex h-7 w-7 items-center justify-center rounded-md bg-white text-red-600 shadow"
                                        aria-label="Remove image"
                                      >
                                        <FiX className="h-4 w-4" />
                                      </button>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )}
                          </div>
                        </div>
                      ))}
                  </div>
                )}
              </div>

              <div className="rounded-lg border border-[#E5ECF8] p-4">
                <div className="mb-3 flex items-center justify-between">
                  <h3 className="font-bold text-[#00113A]">Highlights</h3>
                  <button type="button" onClick={() => updateHighlights((highlights) => [...highlights, ''])} className="text-sm font-bold text-[#0037AD]">Add highlight</button>
                </div>
                <div className="space-y-2">
                  {form.highlights.map((highlight, index) => (
                    <div key={index} className="grid gap-2 md:grid-cols-[1fr_auto]">
                      <input
                        value={highlight}
                        onChange={(event) =>
                          updateHighlights((highlights) => highlights.map((item, itemIndex) => itemIndex === index ? event.target.value : item))
                        }
                        className="h-11 w-full rounded-lg border border-[#D9E4F5] bg-[#F7FAFF] px-4 outline-none focus:border-[#0037AD]"
                        placeholder="Highlight"
                      />
                      <button
                        type="button"
                        onClick={() => updateHighlights((highlights) => highlights.filter((_, itemIndex) => itemIndex !== index))}
                        className="h-11 rounded-lg border border-red-200 bg-white px-4 text-sm font-bold text-red-600 hover:bg-red-50"
                      >
                        Remove
                      </button>
                    </div>
                  ))}
                  {form.highlights.length === 0 && (
                    <div className="rounded-lg bg-[#F7FAFF] px-4 py-5 text-center text-sm font-semibold text-[#5E6675]">
                      No highlights added.
                    </div>
                  )}
                </div>
              </div>

              <div className="rounded-lg border border-[#E5ECF8] p-4">
                <div className="mb-3 flex items-center justify-between">
                  <h3 className="font-bold text-[#00113A]">Sections</h3>
                  <button type="button" onClick={addSection} className="text-sm font-bold text-[#0037AD]">Add section</button>
                </div>
                <div className="space-y-4">
                  {form.sections.map((section, sectionIndex) => (
                    <div key={sectionIndex} className="rounded-lg bg-[#F7FAFF] p-4">
                      <div className="mb-3 grid gap-2 md:grid-cols-[1fr_auto]">
                        <input value={section.name} onChange={(event) => updateSectionName(sectionIndex, event.target.value)} className="h-11 w-full rounded-lg border border-[#D9E4F5] bg-white px-4 outline-none focus:border-[#0037AD]" placeholder="Section name" />
                        <button
                          type="button"
                          onClick={() => removeSection(sectionIndex)}
                          className="h-11 rounded-lg border border-red-200 bg-white px-4 text-sm font-bold text-red-600 hover:bg-red-50"
                        >
                          Remove section
                        </button>
                      </div>
                      <div className="space-y-2">
                        {section.items.map((item, itemIndex) => (
                          <div key={itemIndex} className="grid gap-2 md:grid-cols-[1fr_1fr_auto]">
                            <input value={item.key} onChange={(event) => updateSectionItem(sectionIndex, itemIndex, 'key', event.target.value)} className="h-11 rounded-lg border border-[#D9E4F5] bg-white px-4 outline-none focus:border-[#0037AD]" placeholder="Key" />
                            <input value={item.value} onChange={(event) => updateSectionItem(sectionIndex, itemIndex, 'value', event.target.value)} className="h-11 rounded-lg border border-[#D9E4F5] bg-white px-4 outline-none focus:border-[#0037AD]" placeholder="Value" />
                            <button
                              type="button"
                              onClick={() => removeSectionItem(sectionIndex, itemIndex)}
                              className="h-11 rounded-lg border border-red-200 bg-white px-4 text-sm font-bold text-red-600 hover:bg-red-50"
                            >
                              Remove
                            </button>
                          </div>
                        ))}
                        {section.items.length === 0 && (
                          <div className="rounded-lg bg-white px-4 py-4 text-center text-sm font-semibold text-[#5E6675]">
                            No section items added.
                          </div>
                        )}
                      </div>
                      <button type="button" onClick={() => addSectionItem(sectionIndex)} className="mt-3 text-sm font-bold text-[#0037AD]">Add item</button>
                    </div>
                  ))}
                  {form.sections.length === 0 && (
                    <div className="rounded-lg bg-[#F7FAFF] px-4 py-8 text-center text-sm font-semibold text-[#5E6675]">
                      No sections added.
                    </div>
                  )}
                </div>
              </div>

              <div className="flex justify-end gap-3 border-t border-[#E5ECF8] pt-4">
                <button type="button" onClick={closeModal} disabled={isSaving} className="h-11 rounded-lg border border-[#D9E4F5] px-5 font-bold text-[#384152]">Cancel</button>
                <button type="submit" disabled={isSaving} className="h-11 rounded-lg bg-[#0037AD] px-5 font-bold text-white disabled:opacity-70">
                  {isSaving ? 'Saving...' : selectedProduct ? 'Save changes' : 'Create product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
