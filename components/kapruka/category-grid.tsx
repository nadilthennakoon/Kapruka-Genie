"use client";

import { Card } from "@/components/ui/card";
import type { Category } from "@/lib/types/shopping";
import { motion } from "motion/react";

type CategoryGridProps = {
  categories: Category[];
};

function CategoryCard({ category }: { category: Category }) {
  return (
    <motion.div
      animate={{ opacity: 1, y: 0 }}
      className="h-full min-w-0"
      initial={{ opacity: 0, y: 8 }}
      transition={{ duration: 0.25, ease: "easeOut" }}
    >
      <Card className="flex h-full min-w-0 items-center justify-center border-border px-3 py-2 shadow-sm transition-colors hover:border-kapruka-purple/40 hover:bg-accent/40">
        <span
          className="line-clamp-2 text-center text-xs font-medium leading-snug text-foreground"
          title={category.name}
        >
          {category.name}
        </span>
      </Card>
    </motion.div>
  );
}

export function CategoryGrid({ categories }: CategoryGridProps) {
  if (categories.length === 0) {
    return null;
  }

  return (
    <div
      aria-label="Available categories"
      className="flex w-full min-w-0 flex-wrap gap-2"
      role="list"
    >
      {categories.map((category) => (
        <div
          className="min-w-0"
          key={category.id}
          role="listitem"
        >
          <CategoryCard category={category} />
        </div>
      ))}
    </div>
  );
}
