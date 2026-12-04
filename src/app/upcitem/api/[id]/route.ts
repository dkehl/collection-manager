import { NextResponse } from "next/server";
import { deleteUPCItem } from "@/lib/databases/upcitem";

type RouteContext = {
  params: Promise<{
    id: string;
  }>;
};

export const DELETE = async (
  _request: Request,
  { params }: RouteContext,
) => {
  const { id } = await params;
  const itemId = Number(id);

  if (!Number.isSafeInteger(itemId) || itemId < 1) {
    return NextResponse.json(
      { message: "A valid UPC item ID is required." },
      { status: 400 },
    );
  }

  try {
    const deleted = await deleteUPCItem(itemId);

    if (!deleted) {
      return NextResponse.json(
        { message: "UPC item was not found." },
        { status: 404 },
      );
    }

    return NextResponse.json({ message: "UPC item deleted." });
  } catch (error) {
    return NextResponse.json(
      {
        message: "UPC item could not be deleted.",
        detail: error instanceof Error ? error.message : "Unknown database error.",
      },
      { status: 500 },
    );
  }
};
