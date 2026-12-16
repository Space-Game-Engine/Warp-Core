import {BadRequestException} from '@nestjs/common';

import {ChangeUnitNameInput} from '@warp-core/user/unit-instance/input/change-unit-name.input';
import {ChangeUnitNameValidator} from '@warp-core/user/unit-instance/input/validator/change-unit-name.validator';

describe('Change unit name validator', () => {
	const validator = new ChangeUnitNameValidator();
	const metadata = {type: 'body' as const, metatype: ChangeUnitNameInput};

	describe('transform', () => {
		it('should return input when name is correct', async () => {
			const input = {unitInstanceId: 1, name: 'Rex'};

			expect(await validator.transform(input, metadata)).toBe(input);
		});

		it.each(['', '   ', 'a'.repeat(51)])(
			'should throw error when name is "%s"',
			async name => {
				await expect(
					validator.transform({unitInstanceId: 1, name}, metadata),
				).rejects.toThrow(BadRequestException);
			},
		);
	});
});
