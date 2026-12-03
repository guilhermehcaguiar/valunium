import type { Metadata } from "next";
import { PageHeader } from "@/components/app-shell/app-shell";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CategoryList } from "@/features/categories/category-list";
import { requireUserId } from "@/server/auth";
import { listCategoryTree } from "@/server/categories";

export const metadata: Metadata = { title: "Categorias" };

export default async function CategoriesPage() {
  const userId = await requireUserId();
  const [expense, income] = await Promise.all([
    listCategoryTree(userId, "expense"),
    listCategoryTree(userId, "income"),
  ]);

  return (
    <>
      <PageHeader title="Categorias" description="Organize receitas e despesas em até dois níveis." />
      <Tabs defaultValue="expense">
        <TabsList className="mb-4">
          <TabsTrigger value="expense">Despesas</TabsTrigger>
          <TabsTrigger value="income">Receitas</TabsTrigger>
        </TabsList>
        <TabsContent value="expense">
          <CategoryList kind="expense" tree={expense} />
        </TabsContent>
        <TabsContent value="income">
          <CategoryList kind="income" tree={income} />
        </TabsContent>
      </Tabs>
    </>
  );
}
