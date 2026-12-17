import {Injectable, Logger} from '@nestjs/common';

import {InternalEmitterError} from '@warp-core/core/utils/internal-exchange';
import {BuildingQueueElementModel} from '@warp-core/database/model/building-queue-element.model';
import {HabitatResourceRepository} from '@warp-core/database/repository/habitat-resource.repository';
import {BuildingZoneEmitter} from '@warp-core/user/building-zone';
import {BuildingQueueProcessing} from '@warp-core/user/queue/building-queue';
import {UnitQueueProcessing} from '@warp-core/user/queue/unit-queue';
import {ResourceCalculatorService} from '@warp-core/user/resources/service/calculate/resource-calculator.service';
import {UnitInstanceQueryEmitter} from '@warp-core/user/unit-instance';

@Injectable()
export class RecalculateResourcesOnQueueUpdate {
	private readonly logger = new Logger(RecalculateResourcesOnQueueUpdate.name);

	constructor(
		private readonly buildingZoneEmitter: BuildingZoneEmitter,
		private readonly unitInstanceEmitter: UnitInstanceQueryEmitter,
		private readonly habitatResourceRepository: HabitatResourceRepository,
		private readonly resourceCalculatorService: ResourceCalculatorService,
	) {}

	public async updateLastCalculationDateOnHabitatResource({
		queueElement,
	}: BuildingQueueProcessing): Promise<void> {
		this.logger.debug('Checking building production resources');

		const habitatId = await queueElement.getHabitatId();
		const producedResourcesIds = await this.getProducedResourcesIds(
			queueElement,
			habitatId,
		);

		await this.recalculateResources(
			producedResourcesIds,
			habitatId,
			queueElement.endTime,
		);
	}

	/**
	 * Has to be called before units from the queue element are created,
	 * so their production counts only from the end of the queue element.
	 */
	public async updateLastCalculationDateOnUnitProduction({
		queueElement,
	}: UnitQueueProcessing): Promise<void> {
		this.logger.debug('Checking unit production resources');

		const habitatId = await queueElement.getHabitatId();
		const {data: capabilities, error} =
			await this.unitInstanceEmitter.getCalculatedCapabilitiesForUnit({
				habitatId: habitatId,
				unitId: queueElement.unitId,
			});

		if (error) {
			throw new InternalEmitterError(error.message);
		}

		await this.recalculateResources(
			(capabilities?.production ?? []).map(production => production.resourceId),
			habitatId,
			queueElement.endTime,
		);
	}

	private async recalculateResources(
		producedResourcesIds: string[],
		habitatId: number,
		calculationTime: Date,
	): Promise<void> {
		if (producedResourcesIds.length === 0) {
			this.logger.debug('Queued element does not produce anything');
			return;
		}

		this.logger.debug('Updating last calculation date if needed');

		// stored values, because calculation below starts from lastCalculationTime
		const resources =
			await this.habitatResourceRepository.getStoredHabitatResourcesByIds(
				producedResourcesIds,
				habitatId,
			);

		// never move calculation time back, it would count the same period twice
		const resourcesToUpdate = resources.filter(
			resource => resource.lastCalculationTime <= calculationTime,
		);

		if (resourcesToUpdate.length !== resources.length) {
			this.logger.warn(
				`Some resources are already calculated after ${calculationTime.toISOString()}`,
			);
		}

		for (const resource of resourcesToUpdate) {
			await this.resourceCalculatorService.calculateSingleResource(
				resource,
				calculationTime,
			);
			resource.lastCalculationTime = calculationTime;
		}

		await this.habitatResourceRepository.save(resourcesToUpdate);

		this.logger.debug('Last calculation time from habitat resources updated');
	}

	private async getProducedResourcesIds(
		queueElement: BuildingQueueElementModel,
		habitatId: number,
	): Promise<string[]> {
		const {data: capabilities, error} =
			await this.buildingZoneEmitter.getCalculatedCapabilities({
				habitatId: habitatId,
				buildingId: queueElement.buildingId!,
				level: queueElement.endLevel,
			});

		if (error) {
			throw new InternalEmitterError(error.message);
		}

		return (capabilities?.production ?? []).map(
			production => production.resourceId,
		);
	}
}
