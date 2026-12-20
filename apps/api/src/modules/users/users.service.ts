import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, Role, User } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateUserDto, ListUsersQueryDto, PublicUser, UpdateUserDto } from './dto/user.dto';

const BCRYPT_ROUNDS = 10;

export const publicUserSelect = {
  id: true,
  email: true,
  name: true,
  role: true,
  isActive: true,
  createdAt: true,
} satisfies Prisma.UserSelect;

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  findAll(query: ListUsersQueryDto): Promise<PublicUser[]> {
    return this.prisma.user.findMany({
      where: { role: query.role },
      select: publicUserSelect,
      orderBy: { name: 'asc' },
    });
  }

  /** Active therapists, for booking dropdowns. Visible to all staff. */
  findTherapists() {
    return this.prisma.user.findMany({
      where: { role: Role.THERAPIST, isActive: true },
      select: { id: true, name: true },
      orderBy: { name: 'asc' },
    });
  }

  async findOne(id: string): Promise<PublicUser> {
    const user = await this.prisma.user.findUnique({ where: { id }, select: publicUserSelect });
    if (!user) throw new NotFoundException('User not found');
    return user;
  }

  /** Internal: includes the password hash. Only for the auth module. */
  findByEmailWithSecret(email: string): Promise<User | null> {
    return this.prisma.user.findUnique({ where: { email: email.toLowerCase() } });
  }

  async create(dto: CreateUserDto): Promise<PublicUser> {
    return this.prisma.user.create({
      data: {
        email: dto.email.toLowerCase(),
        name: dto.name,
        role: dto.role,
        passwordHash: await bcrypt.hash(dto.password, BCRYPT_ROUNDS),
      },
      select: publicUserSelect,
    });
  }

  async update(id: string, dto: UpdateUserDto, actingUserId: string): Promise<PublicUser> {
    if (id === actingUserId && (dto.isActive === false || (dto.role && dto.role !== Role.ADMIN))) {
      throw new BadRequestException('You cannot deactivate yourself or remove your own admin role');
    }
    const { password, ...rest } = dto;
    return this.prisma.user.update({
      where: { id },
      data: {
        ...rest,
        ...(password ? { passwordHash: await bcrypt.hash(password, BCRYPT_ROUNDS) } : {}),
      },
      select: publicUserSelect,
    });
  }

  /** Staff are deactivated rather than deleted so clinical history keeps its author. */
  deactivate(id: string, actingUserId: string): Promise<PublicUser> {
    return this.update(id, { isActive: false }, actingUserId);
  }
}
