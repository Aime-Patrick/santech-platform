DELETE FROM "CatalogItemSkill"
WHERE "catalogItemId" IN (
  SELECT "id" FROM "CatalogItem" WHERE "category" = 'Programs'
);

DELETE FROM "CatalogItemTool"
WHERE "catalogItemId" IN (
  SELECT "id" FROM "CatalogItem" WHERE "category" = 'Programs'
);
