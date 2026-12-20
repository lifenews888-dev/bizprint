import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

export class ChannelOrderItemDto {
  /** Сайтын барааны slug (feed-ийн id) */
  @IsOptional() @IsString() @MaxLength(80) sku?: string;
  /** Бүтээгдэхүүний төрлийн slug (feed-ийн orderSlug) — products.slug-тай холбоно */
  @IsOptional() @IsString() @MaxLength(80) productSlug?: string;
  @IsString() @MaxLength(200) name: string;
  @Type(() => Number) @IsInt() @Min(1) @Max(1000000) quantity: number;
  @Type(() => Number) @IsNumber() @Min(0) unitPrice: number;
  @Type(() => Number) @IsNumber() @Min(0) totalPrice: number;
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(30)
  @IsString({ each: true })
  @MaxLength(200, { each: true })
  options?: string[];
  @IsOptional() @IsString() @MaxLength(500) note?: string;
}

export class ChannelCustomerDto {
  @IsOptional() @IsString() @MaxLength(160) name?: string;
  @IsOptional()
  @IsString()
  @Matches(/^[+\d][\d\s-]{5,19}$/, { message: 'Утасны дугаар буруу' })
  phone?: string;
}

/** Батлагдсан хэвлэх эх файл (сувагт батлуулсан) */
export class ChannelArtworkFileDto {
  @IsString()
  @MaxLength(1000)
  @Matches(/^https:\/\//, { message: 'Файлын холбоос https байх ёстой' })
  url: string;
  @IsOptional() @IsString() @MaxLength(200) name?: string;
}

/** Гадны суваг (MenuGo гэх мэт) дээр ирсэн захиалга / хүсэлт → bizprint-ийн нэгдсэн захиалга */
export class CreateChannelOrderDto {
  @IsString() @Matches(/^[\w-]{2,24}$/) source: string;
  /** Сувгийн өөрийн захиалгын id — давхар ирвэл нэг л захиалга үүснэ */
  @IsString() @MaxLength(80) externalId: string;
  @IsOptional() @IsString() @MaxLength(40) externalNumber?: string;
  @IsOptional() @IsString() @MaxLength(80) venue?: string;
  @IsOptional()
  @IsIn([
    'delivery',
    'takeaway',
    'dine_in',
    'request',
    'catering',
    'table',
    'room',
  ])
  orderType?: string;
  @ValidateNested()
  @Type(() => ChannelCustomerDto)
  customer: ChannelCustomerDto;
  @IsOptional() @IsString() @MaxLength(500) deliveryAddress?: string;
  @IsOptional() @IsString() @MaxLength(2000) note?: string;
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => ChannelOrderItemDto)
  items?: ChannelOrderItemDto[];
  @IsOptional() @Type(() => Number) @IsNumber() @Min(0) total?: number;
  @IsOptional() @IsString() @MaxLength(300) url?: string;
  /** Сувагт төлбөр орсон бол 'paid' — bizprint дээр markOrderPaid (үйлдвэр оноолт, комисс, Prinity) */
  @IsOptional() @IsIn(['pending', 'paid']) paymentStatus?: string;
  @IsOptional() @IsString() @MaxLength(40) paymentMethod?: string;
  @IsOptional() @IsString() @MaxLength(120) paymentRef?: string;
  /**
   * Хэвлэлийн хаалт: сувагт эх файл батлагдаагүй бол true — төлбөрийг бүртгэнэ,
   * гэхдээ үйлдвэрт хуваарилах, Prinity-д явуулахыг productionReady ирэх хүртэл хойшлуулна.
   */
  @IsOptional() @IsBoolean() productionHold?: boolean;
  /** Эх файл батлагдаж, төлбөр орсон (эсвэл гэрээгээр) — үйлдвэрт явуулж болно */
  @IsOptional() @IsBoolean() productionReady?: boolean;
  /** contract — гэрээт байгууллага: төлбөр орохоос өмнө үйлдвэрт явуулахыг суваг зөвшөөрсөн */
  @IsOptional() @IsIn(['prepaid', 'contract']) paymentTerms?: string;
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => ChannelArtworkFileDto)
  artworkFiles?: ChannelArtworkFileDto[];
}
