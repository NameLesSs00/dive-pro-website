"use client";

import { FormEvent, Suspense, useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import { FiChevronLeft, FiChevronRight, FiFilter, FiSearch, FiX } from "react-icons/fi";
import ApiErrorMessage from "@/components/api/ApiErrorMessage";
import ProductCard from "@/components/ProductCard";
import { usePublicCategories } from "@/features/categories/categoryQueries";
import { usePublicProducts } from "@/features/products/productQueries";
import { usePublicSubCategories } from "@/features/subCategories/subCategoryQueries";
import { usePublicFins } from "@/features/fins/finQueries";
import { usePublicThicknesses } from "@/features/thicknesses/thicknessQueries";
import { Category } from "@/lib/models/category";
import { WETSUIT_TYPES, type ProductType } from "@/lib/models/product";
import { SubCategory } from "@/lib/models/subCategory";
import { isDiveWearName, isWetSuitName } from "@/lib/utils/productDisplay";

const productPageSize = 9;

function getSortableOrder(order: number | string | null | undefined) {
  const numericOrder = Number(order);
  return Number.isFinite(numericOrder) ? numericOrder : Number.MAX_SAFE_INTEGER;
}

function sortByOrder<T extends { order?: number | string | null }>(items: T[]) {
  return items
    .map((item, index) => ({ item, index }))
    .sort((first, second) => {
      const orderDifference = getSortableOrder(first.item.order) - getSortableOrder(second.item.order);
      return orderDifference || first.index - second.index;
    })
    .map(({ item }) => item);
}

function toNumberParam(value: string | null) {
  const numericValue = Number(value);
  return Number.isFinite(numericValue) && numericValue > 0 ? numericValue : null;
}

function getSubCategoriesForCategory(subCategories: SubCategory[], categoryId: number | null) {
  if (!categoryId) return [];
  return subCategories.filter((subCategory) => subCategory.categoryId === categoryId);
}

function isWetSuitsCategoryName(name: string) {
  return isWetSuitName(name);
}

function ListSkeleton() {
  return (
    <div className="space-y-2">
      {[0, 1, 2, 3, 4].map((item) => (
        <div key={item} className="h-5 animate-pulse rounded bg-[#F2F6FF]" />
      ))}
    </div>
  );
}

type WetSuitTypeFilterProps = {
  selectedType: ProductType | null;
  onTypeChange: (type: ProductType | null) => void;
  disabled?: boolean;
  titleClassName: string;
  labelClassName: string;
};

function WetSuitTypeFilter({
  selectedType,
  onTypeChange,
  disabled = false,
  titleClassName,
  labelClassName,
}: WetSuitTypeFilterProps) {
  return (
    <>
      <h3 className={titleClassName}>Wet Suit Type</h3>
      <p className="mb-3 text-xs leading-5 text-[#7A8494]">
        {disabled ? 'Available when a wetsuit category is selected.' : 'Choose a wetsuit style.'}
      </p>
      <div className={`space-y-1 ${disabled ? 'opacity-55' : ''}`}>
        {WETSUIT_TYPES.map((type) => {
          const isActive = selectedType === type;

          return (
            <label key={type} className={`${labelClassName} ${disabled ? 'cursor-not-allowed' : ''}`}>
              <input
                type="checkbox"
                checked={isActive}
                disabled={disabled}
                onChange={() => onTypeChange(isActive ? null : type)}
                className="h-4 w-4 rounded border-[#C8D3E4] accent-[#0037AD]"
              />
              <span>{type}</span>
            </label>
          );
        })}
      </div>
    </>
  );
}

function ProductsPageFallback() {
  return (
    <div className="min-h-screen bg-white px-4 py-12">
      <div className="mx-auto max-w-[1440px] space-y-8">
        <div className="h-64 animate-pulse rounded-[28px] bg-[#EAF1FF]" />
        <div className="grid gap-6 lg:grid-cols-3">
          {[0, 1, 2].map((item) => (
            <div key={item} className="h-80 animate-pulse rounded-[24px] bg-[#F2F6FF]" />
          ))}
        </div>
      </div>
    </div>
  );
}

function ProductsPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryCategoryId = toNumberParam(searchParams.get("categoryId"));
  const querySubCategoryId = toNumberParam(searchParams.get("subCategoryId"));
  const queryThicknessId = toNumberParam(searchParams.get("thicknessId"));
  const queryFinId = toNumberParam(searchParams.get("finId"));
  const querySearch = (searchParams.get("search") ?? "").trim();
  const [selectedCategoryId, setSelectedCategoryId] = useState<number | null>(queryCategoryId);
  const [selectedSubCategoryIds, setSelectedSubCategoryIds] = useState<number[]>(
    querySubCategoryId ? [querySubCategoryId] : []
  );
  const [prevQuerySearch, setPrevQuerySearch] = useState(querySearch);
  const [searchInput, setSearchInput] = useState(querySearch);
  const [search, setSearch] = useState(querySearch);
  const [selectedProductType, setSelectedProductType] = useState<ProductType | null>(null);
  const [selectedThicknessId, setSelectedThicknessId] = useState<number | null>(queryThicknessId);
  const [selectedFinId, setSelectedFinId] = useState<number | null>(queryFinId);
  const [pageNumber, setPageNumber] = useState(1);
  const [isMobileFiltersOpen, setIsMobileFiltersOpen] = useState(false);

  useEffect(() => {
    if (!isMobileFiltersOpen) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [isMobileFiltersOpen]);

  if (prevQuerySearch !== querySearch) {
    setPrevQuerySearch(querySearch);
    setSearchInput(querySearch);
    setSearch(querySearch);
    setPageNumber(1);
  }

  const categoriesQuery = usePublicCategories({ pageNumber: 1, pageSize: 100, search: "" });
  const subCategoriesQuery = usePublicSubCategories({ pageNumber: 1, pageSize: 200, search: "" });
  const thicknessesQuery = usePublicThicknesses({ pageNumber: 1, pageSize: 100, search: "" });
  const finsQuery = usePublicFins({ pageNumber: 1, pageSize: 100, search: "" });
  const categories = useMemo(
    () => sortByOrder(categoriesQuery.data?.categories ?? []),
    [categoriesQuery.data?.categories]
  );
  const subCategories = useMemo(
    () => sortByOrder(subCategoriesQuery.data?.subCategories ?? []),
    [subCategoriesQuery.data?.subCategories]
  );
  const thicknesses = thicknessesQuery.data?.thicknesses ?? [];
  const fins = finsQuery.data?.fins ?? [];

  const selectedSubCategories = subCategories.filter((subCategory) => selectedSubCategoryIds.includes(subCategory.id));
  const selectedSubCategory = selectedSubCategories[0] ?? null;
  const effectiveCategoryId = selectedCategoryId ?? selectedSubCategory?.categoryId ?? null;
  const selectedCategory = categories.find((category) => category.id === effectiveCategoryId) ?? null;
  const isDiveWearCategorySelected = Boolean(
    selectedCategory && (isDiveWearName(selectedCategory.name) || isWetSuitsCategoryName(selectedCategory.name))
  );
  const hasWetSuitSubCategorySelected = selectedSubCategories.some((subCategory) =>
    isWetSuitsCategoryName(subCategory.name)
  );
  const canUseWetSuitTypeFilter = Boolean(
    hasWetSuitSubCategorySelected || (isDiveWearCategorySelected && selectedSubCategories.length === 0)
  );
  const effectiveProductType = canUseWetSuitTypeFilter ? selectedProductType : null;
  const activeSubCategories = getSubCategoriesForCategory(subCategories, effectiveCategoryId);
  const currentBaseFilterLabel = selectedSubCategories.length
    ? selectedSubCategories.map((subCategory) => subCategory.name).join(", ")
    : selectedCategory?.name || "All products";
  const currentFilterLabel = effectiveProductType ? `${currentBaseFilterLabel} / ${effectiveProductType}` : currentBaseFilterLabel;
  const shouldFilterMultipleSubCategories = selectedSubCategoryIds.length > 1;
  const hasMixedSuitAndOtherSubCategories = Boolean(
    shouldFilterMultipleSubCategories &&
      effectiveProductType &&
      hasWetSuitSubCategorySelected &&
      selectedSubCategories.some((subCategory) => !isWetSuitsCategoryName(subCategory.name))
  );
  const productsQuery = usePublicProducts({
    pageNumber: shouldFilterMultipleSubCategories ? 1 : pageNumber,
    pageSize: shouldFilterMultipleSubCategories ? 500 : productPageSize,
    categoryId: selectedCategoryId,
    subCategoryId: selectedSubCategoryIds.length === 1 ? selectedSubCategoryIds[0] : null,
    type: hasMixedSuitAndOtherSubCategories ? null : effectiveProductType,
    thicknessId: selectedThicknessId,
    finId: selectedFinId,
    search,
  });
  const queriedProducts = productsQuery.data?.products ?? [];
  const products = shouldFilterMultipleSubCategories
    ? queriedProducts.filter((product) => {
        if (!selectedSubCategoryIds.includes(product.subCategoryId)) return false;
        if (hasMixedSuitAndOtherSubCategories && isWetSuitsCategoryName(product.subCategoryName)) {
          return product.type === effectiveProductType;
        }
        return true;
      })
    : queriedProducts;
  const pagination = productsQuery.data?.pagination;
  const totalCount = shouldFilterMultipleSubCategories ? products.length : Number(pagination?.totalCount ?? products.length);
  const totalPages = shouldFilterMultipleSubCategories ? 1 : Math.max(1, Math.ceil(totalCount / productPageSize));
  const allCategoryCount = categories.reduce((sum, category) => sum + Number(category.productCount || 0), 0);
  const activeFilterCount = [
    effectiveCategoryId,
    ...selectedSubCategoryIds,
    effectiveProductType,
    selectedThicknessId,
    selectedFinId,
    search,
  ].filter(Boolean).length;

  const handleCategoryClick = (category: Category) => {
    setSelectedCategoryId(category.id);
    setSelectedSubCategoryIds([]);
    setPageNumber(1);
  };

  const handleAllCategoriesClick = () => {
    setSelectedCategoryId(null);
    setSelectedSubCategoryIds([]);
    setPageNumber(1);
  };

  const handleSubCategoryClick = (subCategory: SubCategory) => {
    const nextSubCategoryIds = selectedSubCategoryIds.includes(subCategory.id)
      ? selectedSubCategoryIds.filter((subCategoryId) => subCategoryId !== subCategory.id)
      : [...selectedSubCategoryIds, subCategory.id];

    setSelectedCategoryId(subCategory.categoryId);
    setSelectedSubCategoryIds(nextSubCategoryIds);
    setPageNumber(1);
  };

  const handleProductTypeChange = (type: ProductType | null) => {
    setSelectedProductType(type);
    setPageNumber(1);
  };

  const updateSelectionParam = (key: string, value: number | null) => {
    const nextParams = new URLSearchParams(searchParams.toString());
    if (value) nextParams.set(key, String(value));
    else nextParams.delete(key);
    router.replace(nextParams.toString() ? `/products?${nextParams.toString()}` : '/products', { scroll: false });
  };

  const handleThicknessChange = (value: number | null) => {
    setSelectedThicknessId(value);
    setPageNumber(1);
    updateSelectionParam('thicknessId', value);
  };

  const handleFinChange = (value: number | null) => {
    setSelectedFinId(value);
    setPageNumber(1);
    updateSelectionParam('finId', value);
  };

  const handleSearchSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmedSearch = searchInput.trim();
    setSearch(trimmedSearch);
    setPageNumber(1);

    const nextParams = new URLSearchParams(searchParams.toString());
    if (trimmedSearch) {
      nextParams.set("search", trimmedSearch);
    } else {
      nextParams.delete("search");
    }
    const nextQuery = nextParams.toString();
    router.replace(nextQuery ? `/products?${nextQuery}` : "/products", { scroll: false });
  };

  const clearSearch = () => {
    setSearchInput("");
    setSearch("");
    setPageNumber(1);

    const nextParams = new URLSearchParams(searchParams.toString());
    nextParams.delete("search");
    const nextQuery = nextParams.toString();
    router.replace(nextQuery ? `/products?${nextQuery}` : "/products", { scroll: false });
  };

  const clearFilters = () => {
    setSelectedCategoryId(null);
    setSelectedSubCategoryIds([]);
    setSelectedProductType(null);
    setSelectedThicknessId(null);
    setSelectedFinId(null);
    setSearchInput("");
    setSearch("");
    setPageNumber(1);
    router.replace("/products", { scroll: false });
  };

  const handleApplyFilters = () => {
    setPageNumber(1);
    setIsMobileFiltersOpen(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div className="relative min-h-screen overflow-hidden bg-white pb-24">
      <section className="relative flex min-h-[390px] w-full items-center overflow-hidden bg-[#E6F0FF] md:min-h-[380px] lg:min-h-[420px]">
        <div className="absolute inset-0 z-0 bg-[radial-gradient(circle_at_82%_42%,rgba(0,55,173,0.18),transparent_34%),linear-gradient(90deg,#E6F0FF_0%,#E6F0FF_48%,rgba(230,240,255,0.68)_68%,rgba(230,240,255,0.24)_100%)]" />
        <div className="relative z-20 mx-auto flex h-full w-full max-w-[1440px] px-4 py-12 md:px-8 md:py-16 xl:px-12">
          <motion.div
            className="max-w-[18rem] rounded-2xl bg-[#E6F0FF]/70 py-2 backdrop-blur-[1px] md:max-w-md md:bg-transparent md:backdrop-blur-0 lg:max-w-xl"
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="mb-6 flex items-center gap-2 text-sm font-semibold text-[#00113A]">
              <Link href="/" className="hover:underline">
                Home
              </Link>
              <span>&gt;</span>
              <span className="text-[#0037AD]">Products</span>
            </div>

            <h1 className="mb-4 text-4xl font-extrabold leading-tight text-[#00113A] md:text-6xl">
              Explore Products
            </h1>
            <p className="text-sm leading-7 text-[#00113A]/85 md:text-lg">
              Start with a category, open its subcategories, then choose the exact product family you want to explore.
            </p>
          </motion.div>
        </div>

        <div className="pointer-events-none absolute inset-0 z-10 mx-auto w-full max-w-[1440px]">
          <div className="absolute right-[-84px] top-[118px] h-[255px] w-[265px] origin-top-right opacity-80 transition-all duration-300 md:right-[140px] md:top-[24px] md:h-[500px] md:w-[520px] md:scale-75 md:opacity-95 lg:scale-90 xl:scale-100">
            <Image src="/products/heroProductsFront.png" alt="Wetsuit Big" fill className="object-contain" priority />
          </div>
          <div className="absolute right-[6px] top-[160px] z-10 h-[210px] w-[160px] origin-top-right opacity-95 drop-shadow-2xl transition-all duration-300 md:right-[82px] md:top-[80px] md:h-[380px] md:w-[310px] md:scale-75 md:opacity-100 lg:scale-90 xl:scale-100">
            <Image src="/products/heroProductsBack.png" alt="Wetsuit Small" fill className="object-contain" priority />
          </div>
        </div>
      </section>

      <section className="mx-auto mt-10 w-full max-w-[1440px] px-4 md:mt-14 md:px-8 xl:px-12">
        {(categoriesQuery.isError || subCategoriesQuery.isError) && (
          <div className="mb-6 grid gap-3 md:grid-cols-2">
            {categoriesQuery.isError && <ApiErrorMessage error={categoriesQuery.error} title="Could not load categories" />}
            {subCategoriesQuery.isError && <ApiErrorMessage error={subCategoriesQuery.error} title="Could not load subcategories" />}
          </div>
        )}

        <div className="grid gap-7 lg:grid-cols-[270px_minmax(0,1fr)] xl:grid-cols-[290px_minmax(0,1fr)]">
          <aside className="hidden lg:block">
            <div className="sticky top-28 rounded-[20px] border border-[#D9E4F5] bg-white p-5 shadow-[0_16px_45px_rgba(0,17,58,0.06)]">
              <div className="flex items-center justify-between gap-3 border-b border-[#E5ECF8] pb-4">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#7A8494]">Refine results</p>
                  <h2 className="mt-1 text-xl font-extrabold text-[#00113A]">Filters</h2>
                </div>
              </div>

              <div className="py-5">
                <div className="mb-3 flex items-center justify-between">
                  <h3 className="text-sm font-extrabold text-[#00113A]">Category</h3>
                  {activeFilterCount > 0 && (
                    <span className="text-xs font-semibold text-[#7A8494]">{activeFilterCount} active</span>
                  )}
                </div>

                {categoriesQuery.isLoading ? (
                  <ListSkeleton />
                ) : (
                  <div className="space-y-1.5">
                    <button
                      type="button"
                      onClick={handleAllCategoriesClick}
                      className={`flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-bold transition-colors ${
                        !effectiveCategoryId
                          ? "bg-[#EAF1FF] text-[#0037AD]"
                          : "text-[#5E6675] hover:bg-[#F7FAFF] hover:text-[#0037AD]"
                      }`}
                    >
                      <span className="min-w-0 break-words [overflow-wrap:anywhere]">All Products</span>
                      <span className={`${!effectiveCategoryId ? "bg-[#0037AD] text-white" : "bg-[#F1F4F9] text-[#7A8494]"} rounded px-2 py-0.5 text-[11px]`}>
                        {allCategoryCount || totalCount}
                      </span>
                    </button>

                    {categories.map((category) => {
                      const isActive = effectiveCategoryId === category.id;

                      return (
                        <button
                          key={category.id}
                          type="button"
                          onClick={() => handleCategoryClick(category)}
                          className={`flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-semibold transition-colors ${
                            isActive
                              ? "bg-[#EAF1FF] text-[#0037AD]"
                              : "text-[#5E6675] hover:bg-[#F7FAFF] hover:text-[#0037AD]"
                          }`}
                        >
                          <span className="min-w-0 break-words [overflow-wrap:anywhere]">{category.name}</span>
                          <span className={`${isActive ? "bg-[#0037AD] text-white" : "bg-[#F1F4F9] text-[#7A8494]"} rounded px-2 py-0.5 text-[11px]`}>
                            {category.productCount}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {(subCategoriesQuery.isLoading || activeSubCategories.length > 0) && (
                <div className="border-t border-[#E5ECF8] py-5">
                  <h3 className="mb-3 text-sm font-extrabold text-[#00113A]">Subcategories</h3>

                  {subCategoriesQuery.isLoading ? (
                    <ListSkeleton />
                  ) : (
                    <div className="space-y-1">
                      {activeSubCategories.map((subCategory) => {
                        const isActive = selectedSubCategoryIds.includes(subCategory.id);

                        return (
                          <label
                            key={subCategory.id}
                            className={`flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2 text-sm font-semibold transition-colors ${
                              isActive
                                ? "bg-[#EAF1FF] text-[#0037AD]"
                                : "text-[#5E6675] hover:bg-[#F7FAFF] hover:text-[#0037AD]"
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={isActive}
                              onChange={() => handleSubCategoryClick(subCategory)}
                              className="h-4 w-4 rounded border-[#C8D3E4] accent-[#0037AD]"
                            />
                            <span className="min-w-0 break-words [overflow-wrap:anywhere]">{subCategory.name}</span>
                          </label>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              <div className="border-t border-[#E5ECF8] py-5">
                <WetSuitTypeFilter
                  selectedType={selectedProductType}
                  onTypeChange={handleProductTypeChange}
                  disabled={!canUseWetSuitTypeFilter}
                  titleClassName="mb-1 text-sm font-extrabold text-[#00113A]"
                  labelClassName="flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2 text-sm font-semibold text-[#5E6675] transition-colors hover:bg-[#F7FAFF] hover:text-[#0037AD]"
                />
              </div>
              <div className="border-t border-[#E5ECF8] py-5">
                <h3 className="mb-3 text-sm font-extrabold text-[#00113A]">Material Thickness</h3>
                <div className="flex flex-wrap gap-2">
                  {thicknesses.map((thickness) => (
                    <label
                      key={thickness.id}
                      className={`cursor-pointer rounded-full border px-3 py-1.5 text-xs font-bold transition-colors ${
                        selectedThicknessId === thickness.id
                          ? "border-[#0037AD] bg-[#EAF1FF] text-[#0037AD]"
                          : "border-[#D9E4F5] bg-white text-[#5E6675] hover:border-[#0037AD]"
                      }`}
                    >
                      <input type="checkbox" checked={selectedThicknessId === thickness.id} onChange={() => handleThicknessChange(selectedThicknessId === thickness.id ? null : thickness.id)} className="sr-only" />
                      <span>{thickness.value}</span>
                    </label>
                  ))}
                </div>
              </div>
              <div className="border-t border-[#E5ECF8] pt-5">
                <h3 className="mb-3 text-sm font-extrabold text-[#00113A]">Fin Size</h3>
                <div className="flex flex-wrap gap-2">
                  {fins.map((fin) => (
                    <label
                      key={fin.id}
                      className={`cursor-pointer rounded-full border px-3 py-1.5 text-xs font-bold transition-colors ${
                        selectedFinId === fin.id
                          ? "border-[#0037AD] bg-[#EAF1FF] text-[#0037AD]"
                          : "border-[#D9E4F5] bg-white text-[#5E6675] hover:border-[#0037AD]"
                      }`}
                    >
                      <input type="checkbox" checked={selectedFinId === fin.id} onChange={() => handleFinChange(selectedFinId === fin.id ? null : fin.id)} className="sr-only" />
                      <span>{fin.value}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="grid gap-3 border-t border-[#E5ECF8] pt-5">
                <button
                  type="button"
                  onClick={clearFilters}
                  disabled={activeFilterCount === 0}
                  className="h-12 w-full rounded-lg border border-[#D9E4F5] bg-white px-5 text-sm font-bold text-[#0037AD] transition-colors hover:bg-[#F7FAFF] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Clear all filters
                </button>
                <button
                  type="button"
                  onClick={handleApplyFilters}
                  className="h-12 w-full rounded-lg bg-[#0037AD] px-5 text-sm font-bold text-white transition-colors hover:bg-[#00267A]"
                >
                  Apply filters
                </button>
              </div>
            </div>
          </aside>

          <div className="min-w-0">
            <button
              type="button"
              onClick={() => setIsMobileFiltersOpen((current) => !current)}
              aria-expanded={isMobileFiltersOpen}
              className="mb-4 flex h-12 w-full items-center justify-center gap-2 rounded-lg border border-[#0037AD] bg-white px-5 text-sm font-bold text-[#0037AD] shadow-sm transition-colors hover:bg-[#EEF4FF] lg:hidden"
            >
              <FiFilter className="h-4 w-4" />
              Filters
              {activeFilterCount > 0 && (
                <span className="rounded bg-[#0037AD] px-2 py-0.5 text-xs font-bold text-white">
                  {activeFilterCount}
                </span>
              )}
            </button>

            {isMobileFiltersOpen && (
              <div className="fixed inset-0 z-[70] lg:hidden">
                <motion.button
                  type="button"
                  aria-label="Close filters"
                  onClick={() => setIsMobileFiltersOpen(false)}
                  className="absolute inset-0 bg-[#00113A]/45 backdrop-blur-[2px]"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ duration: 0.2 }}
                />
                <motion.aside
                  aria-label="Product filters"
                  className="absolute inset-y-0 left-0 flex w-[min(88vw,380px)] flex-col bg-white shadow-[12px_0_40px_rgba(0,17,58,0.18)]"
                  initial={{ x: "-100%" }}
                  animate={{ x: 0 }}
                  transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                >
                  <div className="flex items-center justify-between border-b border-[#E5ECF8] px-5 py-4">
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#7A8494]">Refine results</p>
                      <h2 className="mt-1 text-lg font-extrabold text-[#00113A]">Filters</h2>
                    </div>
                    <button
                      type="button"
                      onClick={() => setIsMobileFiltersOpen(false)}
                      className="flex h-10 w-10 items-center justify-center rounded-full bg-[#F7FAFF] text-[#0037AD] transition-colors hover:bg-[#EAF1FF]"
                      aria-label="Close filters"
                    >
                      <FiX className="h-5 w-5" />
                    </button>
                  </div>

                  <div className="flex-1 overflow-y-auto px-5 pb-8">
                <div className="mb-6">
                  <div className="pt-5" />
                  <h3 className="mb-3 text-sm font-extrabold text-[#00113A]">Category</h3>

                  {categoriesQuery.isLoading ? (
                    <ListSkeleton />
                  ) : (
                    <div className="space-y-1.5">
                      <button
                        type="button"
                        onClick={handleAllCategoriesClick}
                        className={`flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-bold transition-colors ${
                          !effectiveCategoryId ? "bg-[#EAF1FF] text-[#0037AD]" : "text-[#5E6675]"
                        }`}
                      >
                        <span>All Products</span>
                        <span className={`${!effectiveCategoryId ? "bg-[#0037AD] text-white" : "bg-[#F1F4F9] text-[#7A8494]"} rounded px-2 py-0.5 text-[11px]`}>
                          {allCategoryCount || totalCount}
                        </span>
                      </button>

                      {categories.map((category) => {
                        const isActive = effectiveCategoryId === category.id;

                        return (
                          <button
                            key={category.id}
                            type="button"
                            onClick={() => handleCategoryClick(category)}
                            className={`flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-semibold transition-colors ${
                              isActive ? "bg-[#EAF1FF] text-[#0037AD]" : "text-[#5E6675]"
                            }`}
                          >
                            <span className="min-w-0 break-words [overflow-wrap:anywhere]">{category.name}</span>
                            <span className={`${isActive ? "bg-[#0037AD] text-white" : "bg-[#F1F4F9] text-[#7A8494]"} rounded px-2 py-0.5 text-[11px]`}>
                              {category.productCount}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                {(subCategoriesQuery.isLoading || activeSubCategories.length > 0) && (
                  <div className="border-t border-[#E5ECF8] py-5">
                    <h3 className="mb-3 text-sm font-extrabold text-[#00113A]">Subcategories</h3>
                    {subCategoriesQuery.isLoading ? (
                      <ListSkeleton />
                    ) : (
                      <div className="space-y-1">
                        {activeSubCategories.map((subCategory) => {
                          const isActive = selectedSubCategoryIds.includes(subCategory.id);

                          return (
                            <label
                              key={subCategory.id}
                              className={`flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2 text-sm font-semibold ${
                                isActive ? "bg-[#EAF1FF] text-[#0037AD]" : "text-[#5E6675]"
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={isActive}
                                onChange={() => handleSubCategoryClick(subCategory)}
                                className="h-4 w-4 rounded border-[#C8D3E4] accent-[#0037AD]"
                              />
                              <span className="min-w-0 break-words [overflow-wrap:anywhere]">{subCategory.name}</span>
                            </label>
                          );
                        })}
                      </div>
                  )}
                </div>
              )}

                <div className="border-t border-[#E5ECF8] py-5">
                  <WetSuitTypeFilter
                    selectedType={selectedProductType}
                    onTypeChange={handleProductTypeChange}
                    disabled={!canUseWetSuitTypeFilter}
                    titleClassName="mb-1 text-sm font-extrabold text-[#00113A]"
                    labelClassName="flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2 text-sm font-semibold text-[#5E6675]"
                  />
                </div>
                <div className="border-t border-[#E5ECF8] py-5">
                  <h3 className="mb-3 text-sm font-extrabold text-[#00113A]">Material Thickness</h3>
                  <div className="flex flex-wrap gap-2">
                    {thicknesses.map((thickness) => (
                      <label
                        key={thickness.id}
                        className={`cursor-pointer rounded-full border px-3 py-1.5 text-xs font-bold ${
                          selectedThicknessId === thickness.id
                            ? "border-[#0037AD] bg-[#EAF1FF] text-[#0037AD]"
                            : "border-[#D9E4F5] bg-white text-[#5E6675]"
                        }`}
                      >
                        <input type="checkbox" checked={selectedThicknessId === thickness.id} onChange={() => handleThicknessChange(selectedThicknessId === thickness.id ? null : thickness.id)} className="sr-only" />
                        <span>{thickness.value}</span>
                      </label>
                    ))}
                  </div>
                </div>
                <div className="border-t border-[#E5ECF8] pt-5">
                  <h3 className="mb-3 text-sm font-extrabold text-[#00113A]">Fin Size</h3>
                  <div className="flex flex-wrap gap-2">
                    {fins.map((fin) => (
                      <label
                        key={fin.id}
                        className={`cursor-pointer rounded-full border px-3 py-1.5 text-xs font-bold ${
                          selectedFinId === fin.id
                            ? "border-[#0037AD] bg-[#EAF1FF] text-[#0037AD]"
                            : "border-[#D9E4F5] bg-white text-[#5E6675]"
                        }`}
                      >
                        <input type="checkbox" checked={selectedFinId === fin.id} onChange={() => handleFinChange(selectedFinId === fin.id ? null : fin.id)} className="sr-only" />
                        <span>{fin.value}</span>
                      </label>
                    ))}
                  </div>
                  </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3 border-t border-[#E5ECF8] bg-white px-5 py-4">
                    <button
                      type="button"
                      onClick={clearFilters}
                      disabled={activeFilterCount === 0}
                      className="h-12 rounded-lg border border-[#D9E4F5] bg-white px-4 text-sm font-bold text-[#0037AD] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      Clear all
                    </button>
                    <button
                      type="button"
                      onClick={handleApplyFilters}
                      className="h-12 rounded-lg bg-[#0037AD] px-4 text-sm font-bold text-white"
                    >
                      Apply
                    </button>
                  </div>
                </motion.aside>
              </div>
            )}

            <div className="mb-6 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
              <form onSubmit={handleSearchSubmit} className="relative w-full md:max-w-[560px]">
                <button
                  type="submit"
                  aria-label="Search products"
                  className="absolute left-4 top-1/2 -translate-y-1/2 text-[#0037AD] transition-opacity hover:opacity-80"
                >
                  <FiSearch className="h-4 w-4" />
                </button>
                <input
                  value={searchInput}
                  onChange={(event) => setSearchInput(event.target.value)}
                  className="h-12 w-full rounded-full border border-transparent bg-[#F6F7FA] pl-11 pr-11 text-sm text-[#00113A] outline-none transition-colors placeholder:text-[#A3AAB7] focus:border-[#0037AD] focus:bg-white focus:ring-2 focus:ring-[#0037AD]/10"
                  placeholder="Search Product..."
                />
                {(searchInput || search) && (
                  <button
                    type="button"
                    onClick={clearSearch}
                    aria-label="Clear search"
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-[#7A8494] transition-colors hover:text-[#0037AD]"
                  >
                    <FiX className="h-4 w-4" />
                  </button>
                )}
              </form>

            </div>

            <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="break-words text-xl font-extrabold text-[#00113A] [overflow-wrap:anywhere] md:text-2xl">{currentFilterLabel}</h2>
                <div className="mt-1.5 flex flex-wrap items-center gap-2.5">
                  <p className="text-sm font-semibold text-[#5E6675]">{totalCount} products found</p>
                  {search && (
                    <button
                      type="button"
                      onClick={clearSearch}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#EEF3FF] px-3 py-1 text-xs font-bold text-[#0037AD] transition-colors hover:bg-[#DCE7FF]"
                    >
                      <span>Search: &ldquo;{search}&rdquo;</span>
                      <FiX className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
              {activeFilterCount > 0 && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="rounded-full border border-[#D9E4F5] px-4 py-2 text-xs font-bold text-[#0037AD] transition-colors hover:bg-[#EEF3FF]"
                >
                  Reset all
                </button>
              )}
            </div>

            {productsQuery.isLoading && (
              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-3">
                {Array.from({ length: 6 }, (_, index) => (
                  <div key={index} className="h-[430px] animate-pulse rounded-[24px] bg-[#F2F6FF]" />
                ))}
              </div>
            )}

            {productsQuery.isError && <ApiErrorMessage error={productsQuery.error} title="Could not load products" />}

            {!productsQuery.isLoading && !productsQuery.isError && products.length > 0 && (
              <>
                <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-3">
                  {products.map((product) => (
                    <ProductCard key={product.id} product={product} />
                  ))}
                </div>

                <div className="mt-10 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setPageNumber((current) => Math.max(1, current - 1))}
                    disabled={pageNumber <= 1}
                    className="flex h-10 w-10 items-center justify-center rounded-lg border border-gray-200 text-gray-500 transition-colors hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <FiChevronLeft />
                  </button>
                  <span className="rounded-lg bg-[#0037AD] px-4 py-2 text-sm font-bold text-white">
                    {pageNumber} / {totalPages}
                  </span>
                  <button
                    type="button"
                    onClick={() => setPageNumber((current) => Math.min(totalPages, current + 1))}
                    disabled={pageNumber >= totalPages}
                    className="flex h-10 w-10 items-center justify-center rounded-lg border border-gray-200 text-gray-500 transition-colors hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <FiChevronRight />
                  </button>
                </div>
              </>
            )}

            {!productsQuery.isLoading && !productsQuery.isError && products.length === 0 && (
              <div className="rounded-[24px] border border-[#E5ECF8] bg-[#F7FAFF] px-6 py-16 text-center">
                <h3 className="text-2xl font-extrabold text-[#00113A]">No products found</h3>
                <p className="mt-2 text-[#5E6675]">
                  {search ? `No results matched "${search}". Try another keyword or reset your filters.` : "Try another category, sub category, or search term."}
                </p>
                {activeFilterCount > 0 && (
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="mt-6 inline-flex items-center justify-center rounded-full bg-[#0037AD] px-6 py-2.5 text-sm font-bold text-white transition-colors hover:bg-[#00267A]"
                  >
                    Reset search & filters
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}

export default function ProductsPage() {
  return (
    <Suspense fallback={<ProductsPageFallback />}>
      <ProductsPageContent />
    </Suspense>
  );
}
