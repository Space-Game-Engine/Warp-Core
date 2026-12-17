import {Injectable} from '@nestjs/common';

import {InternalExchangeQuery} from '@warp-core/core/utils/internal-exchange';
import {CalculatedCapabilitiesModel} from '@warp-core/database/model/capability/calculated-capabilities.model';
import {UnitInstanceModel} from '@warp-core/database/model/unit/unit-instance.model';
import {UnitInstanceCapabilities} from '@warp-core/user/unit-instance/exchange/query/types';
import {UnitInstanceQueryNames} from '@warp-core/user/unit-instance/exchange/query/unit-instance-query.names';
import {CalculateUnitInstanceCapabilitiesService} from '@warp-core/user/unit-instance/service/calculate-unit-instance-capabilities.service';
import {UnitInstanceService} from '@warp-core/user/unit-instance/service/unit-instance.service';

@Injectable()
export class UnitInstanceQuerySubscriber {
	constructor(
		private readonly unitInstanceService: UnitInstanceService,
		private readonly calculateCapabilitiesService: CalculateUnitInstanceCapabilitiesService,
	) {}

	@InternalExchangeQuery(UnitInstanceQueryNames.CreateUnitInstances)
	public createUnitInstances({
		habitatId,
		unitId,
		amount,
	}: {
		habitatId: number;
		unitId: string;
		amount: number;
	}): Promise<UnitInstanceModel[]> {
		return this.unitInstanceService.createUnitInstances(
			habitatId,
			unitId,
			amount,
		);
	}

	@InternalExchangeQuery(
		UnitInstanceQueryNames.GetCalculatedCapabilitiesForUnit,
	)
	public getCalculatedCapabilitiesForUnit({
		habitatId,
		unitId,
	}: {
		habitatId: number;
		unitId: string;
	}): Promise<CalculatedCapabilitiesModel> {
		return this.calculateCapabilitiesService.forUnit(habitatId, unitId);
	}

	@InternalExchangeQuery(
		UnitInstanceQueryNames.GetCalculatedCapabilitiesForHabitat,
	)
	public getCalculatedCapabilitiesForHabitat(input: {
		habitatId: number;
	}): Promise<UnitInstanceCapabilities[]> {
		return this.calculateCapabilitiesService.forHabitat(input.habitatId);
	}
}
