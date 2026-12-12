import { NextResponse } from "next/server";
import { openApiDocument } from "@golps/contracts";

export function GET() {
  return NextResponse.json(openApiDocument("/"));
}
