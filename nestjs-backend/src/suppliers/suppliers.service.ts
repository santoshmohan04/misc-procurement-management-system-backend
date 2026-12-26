import {
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { PrismaService } from "../database/prisma.service.js";

export interface SupplierQuery {
  page: number;
  limit: number;
  search?: string;
}

@Injectable()
export class SuppliersService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async create(data: {
    name: string;
    mobile: string;
    email: string;
    company: string;
    address: string;
  }) {
    const email = data.email.toLowerCase().trim();
    const existing = await this.prisma.supplier.findUnique({
      where: { email },
    });
    if (existing && existing.deletedAt === null) {
      throw new ConflictException("Supplier with this email already exists.");
    }
    return this.prisma.supplier.create({
      data: { ...data, email },
    });
  }

  async findAll(query: SupplierQuery) {
    const skip = (query.page - 1) * query.limit;
    const where: Prisma.SupplierWhereInput = {
      deletedAt: null,
      ...(query.search
        ? {
            OR: [
              { name: { contains: query.search, mode: "insensitive" } },
              { company: { contains: query.search, mode: "insensitive" } },
              { email: { contains: query.search, mode: "insensitive" } },
              { address: { contains: query.search, mode: "insensitive" } },
            ],
          }
        : {}),
    };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.supplier.findMany({
        where,
        skip,
        take: query.limit,
        orderBy: { createdAt: "desc" },
      }),
      this.prisma.supplier.count({ where }),
    ]);

    return {
      items,
      total,
      page: query.page,
      limit: query.limit,
      pages: Math.ceil(total / query.limit),
    };
  }

  async findOne(id: string) {
    const supplier = await this.prisma.supplier.findFirst({
      where: { id, deletedAt: null },
    });
    if (!supplier) {
      throw new NotFoundException("Supplier not found.");
    }
    return supplier;
  }

  async update(
    id: string,
    data: Partial<{
      name: string;
      mobile: string;
      email: string;
      company: string;
      address: string;
    }>,
  ) {
    await this.findOne(id);
    return this.prisma.supplier.update({
      where: { id },
      data: {
        ...data,
        ...(data.email ? { email: data.email.toLowerCase().trim() } : {}),
      },
    });
  }

  async softDelete(id: string) {
    await this.findOne(id);
    return this.prisma.supplier.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
  }
}
