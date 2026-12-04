import {
  NextResponse,
} from "next/server";
import {
  getUPCItemByBarcode,
  UPCItemInputSchema,
  insertUPCItem,
  listUPCItems,
} from "@/lib/databases/upcitem";

export const POST = async (request: Request) => {
  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { message: "The item request is invalid." },
      { status: 400 },
    );
  }

  const parsedInput = UPCItemInputSchema.safeParse(body);

  if (!parsedInput.success) {
    const detail = parsedInput.error.issues
      .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
      .join("; ");

    return NextResponse.json(
      {
        message: "The UPC item data is invalid.",
        detail,
      },
      { status: 400 },
    );
  }

  const result = await insertUPCItem(parsedInput.data);

  if (!result.ok) {
    return NextResponse.json(
      {
        message: result.message,
        detail: result.detail,
      },
      { status: result.message.includes("already exists") ? 409 : 500 },
    );
  }

  return NextResponse.json(
    {
      id: result.id,
      message: "UPC item saved.",
    },
    { status: 201 },
  );
};

export const GET = async (request: Request) => {
  const barcode = new URL(request.url).searchParams.get("barcode");

  if (barcode !== null) {
    const normalizedBarcode = barcode.trim();

    if (!/^\d{12}$|^\d{13}$/.test(normalizedBarcode)) {
      return NextResponse.json(
        { message: "Enter a valid 12-digit UPC-A or 13-digit EAN-13 barcode." },
        { status: 400 },
      );
    }

    try {
      return NextResponse.json({
        item: await getUPCItemByBarcode(normalizedBarcode),
      });
    } catch (error) {
      return NextResponse.json(
        {
          message: "UPC item database lookup failed.",
          detail: error instanceof Error
            ? error.message
            : "Unknown database error.",
        },
        { status: 500 },
      );
    }
  }

  return NextResponse.json({
    items: await listUPCItems(),
  });
};
