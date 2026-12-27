import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { Prisma, Role } from "@prisma/client";
import type { AuthenticatedUser } from "../auth/auth.types.js";
import { assertSupplierOwnership } from "../auth/guards/supplier-ownership.guard.js";
import { PrismaService } from "../database/prisma.service.js";

export interface ProductQuery {
  page: number;
  limit: number;
  search?: string;
  supplierId?: string;
  inStock?: boolean;
}

@Injectable()
export class ProductsService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async create(
    data: {
      itemName: string;
      title: string;
      itemBrand: string;
      imageUrl?: string;
      imageKey?: string;
      description: string;
      measuringUnit: string;
      availableQty: number;
      price: number | string;
      inStock?: boolean;
      supplierId?: string;
    },
    user: AuthenticatedUser,
  ) {
    const supplierId =
      user.role === Role.SUPPLIER ? user.supplierId : data.supplierId;
    if (!supplierId) {
      throw new BadRequestException("supplierId is required.");
    }
    assertSupplierOwnership(user, supplierId);

    return this.prisma.product.create({
      data: {
        itemName: data.itemName,
        title: data.title,
        itemBrand: data.itemBrand,
        imageUrl: data.imageUrl ?? null,
        imageKey: data.imageKey ?? null,
        description: data.description,
        measuringUnit: data.measuringUnit,
        availableQty: data.availableQty,
        price: new Prisma.Decimal(data.price),
        inStock: data.inStock ?? data.availableQty > 0,
        supplierId,
      },
    });
  }

  async findAll(query: ProductQuery) {
    const skip = (query.page - 1) * query.limit;
    const where: Prisma.ProductWhereInput = {
      deletedAt: null,
      ...(query.supplierId ? { supplierId: query.supplierId } : {}),
      ...(query.inStock !== undefined ? { inStock: query.inStock } : {}),
      ...(query.search
        ? {
            OR: [
              { title: { contains: query.search, mode: "insensitive" } },
              { itemName: { contains: query.search, mode: "insensitive" } },
              { itemBrand: { contains: query.search, mode: "insensitive" } },
              { description: { contains: query.search, mode: "insensitive" } },
            ],
          }
        : {}),
    };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.product.findMany({
        where,
        skip,
        take: query.limit,
        include: {
          supplier: { select: { id: true, name: true, company: true } },
        },
        orderBy: { createdAt: "desc" },
      }),
      this.prisma.product.count({ where }),
    ]);

    return {
      items,
      total,
      page: query.page,
      limit: query.limit,
      pages: Math.ceil(total / query.limit),
    };
  }

  async findForSupplier(supplierId: string) {
    return this.prisma.product.findMany({
      where: { supplierId, deletedAt: null },
      orderBy: { createdAt: "desc" },
    });
  }

  async update(
    id: string,
    data: Partial<{
      itemName: string;
      title: string;
      itemBrand: string;
      imageUrl: string;
      imageKey: string;
      description: string;
      measuringUnit: string;
      availableQty: number;
      price: number | string;
      inStock: boolean;
    }>,
    user: AuthenticatedUser,
  ) {
    const existing = await this.prisma.product.findFirst({
      where: { id, deletedAt: null },
    });
    if (!existing) {
      throw new NotFoundException("Product not found.");
    }
    assertSupplierOwnership(user, existing.supplierId);

    return this.prisma.product.update({
      where: { id },
      data: {
        ...data,
        ...(data.price !== undefined
          ? { price: new Prisma.Decimal(data.price) }
          : {}),
      },
    });
  }

  async softDelete(id: string, user: AuthenticatedUser) {
    const existing = await this.prisma.product.findFirst({
      where: { id, deletedAt: null },
    });
    if (!existing) {
      throw new NotFoundException("Product not found.");
    }
    assertSupplierOwnership(user, existing.supplierId);

    return this.prisma.product.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
  }
}
