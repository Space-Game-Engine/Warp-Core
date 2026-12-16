import {NotFoundException} from '@nestjs/common';

export class UnitInstanceNotFoundException extends NotFoundException {
	constructor() {
		super('Unit not found');
	}
}
