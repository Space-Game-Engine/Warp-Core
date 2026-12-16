import {Injectable} from '@nestjs/common';

import {CustomValidator} from '@warp-core/core/validation/abstract-custom.validator';
import {ChangeUnitNameInput} from '@warp-core/user/unit-instance/input/change-unit-name.input';

/**
 * All rules are defined on the input itself, this pipe runs them.
 */
@Injectable()
export class ChangeUnitNameValidator extends CustomValidator<ChangeUnitNameInput> {
	protected customValidator(): boolean {
		return true;
	}
}
