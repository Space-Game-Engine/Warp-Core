import {Injectable, Logger} from '@nestjs/common';

import {QueueElementModelInterface} from '@warp-core/core/utils';
import {BuildingQueueHandlerService} from '@warp-core/user/queue/building-queue/building-queue-handler.service';
import {AbstractQueueHandlerService} from '@warp-core/user/queue/core';
import {ResearchQueueHandlerService} from '@warp-core/user/queue/research-queue/research-queue-handler.service';
import {UnitQueueHandlerService} from '@warp-core/user/queue/unit-queue/unit-queue-handler.service';

type QueueHandler = AbstractQueueHandlerService<QueueElementModelInterface>;

type UnresolvedQueueElement = {
	handlerPriority: number;
	handler: QueueHandler;
	queueElement: QueueElementModelInterface;
};

/**
 * Resolves finished elements of every queue in the order they have finished,
 * no matter which queue they come from. Effects of one queue element
 * (e.g. new producer of a resource) must not be applied after effects
 * of an element that finished later.
 */
@Injectable()
export class AllQueuesResolverService {
	private readonly logger = new Logger(AllQueuesResolverService.name);

	private readonly handlers: QueueHandler[];

	constructor(
		buildingQueueHandler: BuildingQueueHandlerService,
		researchQueueHandler: ResearchQueueHandlerService,
		unitQueueHandler: UnitQueueHandlerService,
	) {
		// order is a priority of queues when elements finish at the same time
		this.handlers = [
			buildingQueueHandler,
			researchQueueHandler,
			unitQueueHandler,
		] as QueueHandler[];
	}

	public async resolveQueue(): Promise<void> {
		const unresolvedElements = await this.getSortedUnresolvedElements();

		this.logger.debug(
			`${unresolvedElements.length} queue elements to process in all queues`,
		);

		for (const {handler, queueElement} of unresolvedElements) {
			await handler.processQueueElement(queueElement);
		}
	}

	private async getSortedUnresolvedElements(): Promise<
		UnresolvedQueueElement[]
	> {
		const elementsPerQueue = await Promise.all(
			this.handlers.map(async (handler, handlerPriority) =>
				(await handler.getUnresolvedQueueItems()).map(queueElement => ({
					handlerPriority,
					handler,
					queueElement,
				})),
			),
		);

		return elementsPerQueue
			.flat()
			.sort(
				(first, second) =>
					first.queueElement.endTime.getTime() -
						second.queueElement.endTime.getTime() ||
					first.handlerPriority - second.handlerPriority ||
					(first.queueElement.id ?? 0) - (second.queueElement.id ?? 0),
			);
	}
}
