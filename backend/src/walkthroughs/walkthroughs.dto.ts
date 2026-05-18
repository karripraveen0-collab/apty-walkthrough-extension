import { IsString, IsNotEmpty, IsArray, ValidateNested, IsEnum, IsOptional, IsNumber, IsObject } from 'class-validator';
import { Type } from 'class-transformer';

export class SelectorDto {
  @IsString() @IsNotEmpty() primary!: string;
  @IsOptional() @IsString() textFallback?: string;
  @IsOptional() @IsString() structuralFallback?: string;
  @IsOptional() @IsString() label?: string;
}

export class StepDto {
  @IsString() @IsNotEmpty() id!: string;
  @IsString() @IsNotEmpty() title!: string;
  @IsString() description!: string;
  @IsObject() @ValidateNested() @Type(() => SelectorDto) selector!: SelectorDto;
  @IsEnum(['next-button', 'click-target', 'input-change']) advanceTrigger!: 'next-button' | 'click-target' | 'input-change';
  @IsNumber() order!: number;
}

export class CreateWalkthroughDto {
  @IsString() @IsNotEmpty() title!: string;
  @IsString() @IsNotEmpty() origin!: string;
  @IsString() @IsNotEmpty() pathPattern!: string;
  @IsArray() @ValidateNested({ each: true }) @Type(() => StepDto) steps!: StepDto[];
}

export class UpdateWalkthroughDto {
  @IsOptional() @IsString() @IsNotEmpty() title?: string;
  @IsOptional() @IsString() pathPattern?: string;
  @IsOptional() @IsArray() @ValidateNested({ each: true }) @Type(() => StepDto) steps?: StepDto[];
}
