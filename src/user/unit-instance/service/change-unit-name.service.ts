import {Injectable} from '@nestjs/common';

import {AuthorizedHabitatModel} from '@warp-core/auth';
import {UnitInstanceModel} from '@warp-core/database/model/unit/unit-instance.model';
import {UnitInstanceRepository} from '@warp-core/database/repository/unit-instance.repository';
import {UnitInstanceNotFoundException} from '@warp-core/user/unit-instance/exception/unit-instance-not-found.exception';
import {ChangeUnitNameInput} from '@warp-core/user/unit-instance/input/change-unit-name.input';

@Injectable()
export class ChangeUnitNameService {
	constructor(
		private readonly unitInstanceRepository: UnitInstanceRepository,
		private readonly habitatModel: AuthorizedHabitatModel,
	) {}

	/**
	 * Changes custom name of a unit that belongs to logged in habitat.
	 */
	public async changeName({
		unitInstanceId,
		name,
	}: ChangeUnitNameInput): Promise<UnitInstanceModel> {
		const unitInstance =
			await this.unitInstanceRepository.getSingleUnitInstanceForHabitat(
				unitInstanceId,
				this.habitatModel.id,
			);

		if (!unitInstance) {
			throw new UnitInstanceNotFoundException();
		}

		unitInstance.customName = name.trim();

		await this.unitInstanceRepository.startTransaction();
		try {
			const savedUnitInstance =
				await this.unitInstanceRepository.save(unitInstance);
			await this.unitInstanceRepository.commitTransaction();

			return savedUnitInstance;
		} catch (e) {
			await this.unitInstanceRepository.rollbackTransaction();
			throw e;
		}
	}
}
