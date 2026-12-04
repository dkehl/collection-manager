import {
  type Row,
} from "@libsql/client";
import {
  z,
} from "zod";
import {
  createDatabaseClient,
} from "../client";

export type UPCItemRecord = {
  id: number;
  barcode: string;
  title: string;
  description: string;
  brand: string;
  category: string;
  model: string;
  imageUrl: string;
};

export type UPCItemInput = Omit<UPCItemRecord, "id">;

const UPCItemInputSchema = z.object({
  barcode: z.string().regex(/^\d{12}$|^\d{13}$/),
  title: z.string(),
  description: z.string(),
  brand: z.string(),
  category: z.string(),
  model: z.string(),
  imageUrl: z.string(),
});

const upcItemClient = createDatabaseClient("upcitem");

const mapUPCItem = (row: Row): UPCItemRecord => ({
  id: Number(row.id),
  barcode: String(row.barcode ?? ""),
  title: String(row.title ?? ""),
  description: String(row.description ?? ""),
  brand: String(row.brand ?? ""),
  category: String(row.category ?? ""),
  model: String(row.model ?? ""),
  imageUrl: String(row.imageUrl ?? ""),
});

const insertUPCItem = async (input: UPCItemInput) => {
  const parsedInput = UPCItemInputSchema.parse(input);

  try {
    const result = await upcItemClient.execute({
      sql: `
        INSERT INTO upc_items (
          barcode,
          title,
          description,
          brand,
          category,
          model,
          image_url
        ) VALUES (?, ?, ?, ?, ?, ?, ?)
      `,
      args: [
        parsedInput.barcode,
        parsedInput.title,
        parsedInput.description,
        parsedInput.brand,
        parsedInput.category,
        parsedInput.model,
        parsedInput.imageUrl,
      ],
    });

    if (result.lastInsertRowid === undefined) {
      throw new Error("The database did not return the inserted item ID.");
    }

    return {
      ok: true as const,
      id: Number(result.lastInsertRowid),
    };
  } catch (error) {
    if (
      error instanceof Error
      && error.message.includes("UNIQUE constraint failed")
    ) {
      return {
        ok: false as const,
        message: "An item with this barcode already exists.",
        detail: error.message,
      };
    }

    return {
      ok: false as const,
      message: "UPC item could not be stored.",
      detail: error instanceof Error ? error.message : "Unknown database error.",
    };
  }
};

const listUPCItems = async (): Promise<UPCItemRecord[]> => {
  const result = await upcItemClient.execute(`
    SELECT
      id,
      barcode,
      title,
      description,
      brand,
      category,
      model,
      image_url AS imageUrl
    FROM upc_items
    ORDER BY id DESC
  `);

  return result.rows.map(mapUPCItem);
};

const getUPCItem = async (id: number): Promise<UPCItemRecord | null> => {
  const result = await upcItemClient.execute({
    sql: `
      SELECT
        id,
        barcode,
        title,
        description,
        brand,
        category,
        model,
        image_url AS imageUrl
      FROM upc_items
      WHERE id = ?
    `,
    args: [id],
  });
  const item = result.rows[0];

  return item ? mapUPCItem(item) : null;
};

const getUPCItemByBarcode = async (
  barcode: string,
): Promise<UPCItemRecord | null> => {
  const result = await upcItemClient.execute({
    sql: `
      SELECT
        id,
        barcode,
        title,
        description,
        brand,
        category,
        model,
        image_url AS imageUrl
      FROM upc_items
      WHERE barcode = ?
    `,
    args: [barcode],
  });
  const item = result.rows[0];

  return item ? mapUPCItem(item) : null;
};

const deleteUPCItem = async (id: number): Promise<boolean> => {
  const result = await upcItemClient.execute({
    sql: "DELETE FROM upc_items WHERE id = ?",
    args: [id],
  });

  return result.rowsAffected > 0;
};

export {
  UPCItemInputSchema,
  deleteUPCItem,
  getUPCItem,
  getUPCItemByBarcode,
  insertUPCItem,
  listUPCItems,
};
