import {Field, Int, ObjectType} from '@nestjs/graphql';
import {IsNumber, IsOptional} from 'class-validator';
import {Column, Entity, PrimaryGeneratedColumn} from 'typeorm';

@ObjectType({
	description: 'Capabilities that defines basic information',
})
@Entity({name: 'base-capability'})
export class BaseCapabilityModel {
	@PrimaryGeneratedColumn()
	public id: number;

	@IsNumber()
	@IsOptional()
	@Column({name: 'maxHP', type: 'int', nullable: true})
	@Field(() => Int, {description: 'Max possible HP', nullable: true})
	public maxHP?: number | null;
}
