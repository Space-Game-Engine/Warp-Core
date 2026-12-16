import {Field, InputType, Int} from '@nestjs/graphql';
import {IsInt, IsString, Matches, MaxLength} from 'class-validator';

@InputType({description: 'Changes custom name of a unit'})
export class ChangeUnitNameInput {
	@IsInt({message: 'Id of the unit has to be an integer number.'})
	@Field(() => Int, {description: 'Id of the unit that will be renamed'})
	public unitInstanceId: number;

	@IsString()
	@Matches(/\S/, {message: 'Name of the unit cannot be empty.'})
	@MaxLength(50, {message: 'Name of the unit cannot exceed 50 characters.'})
	@Field(() => String, {description: 'New name of the unit'})
	public name: string;
}
